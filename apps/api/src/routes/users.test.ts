import type { TeamResponse, UserListResponse, UserResponse } from '@duwoh/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  ORIGIN,
  OTHER_STRONG_PASSWORD,
  STRONG_PASSWORD,
  createUser,
  login,
} from '../../test/auth-helpers.js';
import { testConfig, useTestDb } from '../../test/helpers.js';
import { insertProject, setupTeam } from '../../test/resource-helpers.js';
import type { App } from '../app.js';
import { passwordResetTokens, sessions, users } from '../db/schema/index.js';
import { HOUR } from '../lib/tokens.js';

const database = useTestDb();
const db = () => database.db;

/** Token del último enlace de invitación enviado. */
function lastInvitationToken(sent: { text: string }[]): string {
  const match = /\/invitacion\/(\S+)/.exec(sent.at(-1)?.text ?? '');
  if (!match?.[1]) throw new Error('no se envió ninguna invitación');
  return match[1];
}

const accept = (app: App, token: string, password = OTHER_STRONG_PASSWORD) =>
  app.inject({
    method: 'POST',
    url: '/auth/accept-invitation',
    headers: ORIGIN,
    payload: { token, password },
  });

async function invite(team: Awaited<ReturnType<typeof setupTeam>>, email = 'nuevo@duwoh.test') {
  const res = await team.admin.post('/users', { email, name: 'Nuevo', role: 'member' });
  await team.app.background.idle();
  return res;
}

describe('invitaciones', () => {
  it('crea el usuario sin contraseña, con el rol elegido, y manda el enlace', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.post('/users', {
      email: ' Nuevo@Duwoh.test ',
      name: 'Nuevo',
      role: 'admin',
    });
    await team.app.background.idle();
    expect(res.statusCode).toBe(201);
    const { user } = res.json() as UserResponse;
    expect(user).toMatchObject({
      email: 'nuevo@duwoh.test',
      role: 'admin',
      isActive: true,
      invitationPending: true,
      projects: [],
    });
    const [row] = await db().select().from(users).where(eq(users.id, user.id));
    expect(row?.passwordHash).toBeNull();

    expect(team.mail.sent.at(-1)?.to).toBe('nuevo@duwoh.test');
    expect(team.mail.sent.at(-1)?.text).toContain(`${testConfig.webOrigin}/invitacion/`);
    expect(team.mail.sent.at(-1)?.text).toContain('48 horas');
    // En la base, solo el hash.
    const token = lastInvitationToken(team.mail.sent);
    const [stored] = await db()
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, user.id));
    expect(stored?.purpose).toBe('invitation');
    expect(stored?.tokenHash).not.toContain(token);
  });

  it('mientras está pendiente no puede entrar; al aceptar, entra con su contraseña', async () => {
    const team = await setupTeam(db());
    await invite(team);
    expect((await login(team.app, 'nuevo@duwoh.test', '')).statusCode).toBe(400);
    expect((await login(team.app, 'nuevo@duwoh.test', STRONG_PASSWORD)).statusCode).toBe(401);

    const token = lastInvitationToken(team.mail.sent);
    expect((await accept(team.app, token, 'corta')).json().error.code).toBe('WEAK_PASSWORD');
    expect((await accept(team.app, token)).statusCode).toBe(204);
    expect((await login(team.app, 'nuevo@duwoh.test', OTHER_STRONG_PASSWORD)).statusCode).toBe(200);

    const list = (await team.admin.get('/users')).json() as UserListResponse;
    expect(list.users.find((u) => u.email === 'nuevo@duwoh.test')?.invitationPending).toBe(false);
  });

  it('el enlace es de un solo uso y vence a las 48 h', async () => {
    const team = await setupTeam(db());
    await invite(team);
    const token = lastInvitationToken(team.mail.sent);
    expect((await accept(team.app, token)).statusCode).toBe(204);
    expect((await accept(team.app, token)).json().error.code).toBe('INVALID_INVITATION');

    await invite(team, 'otro@duwoh.test');
    const late = lastInvitationToken(team.mail.sent);
    team.time.advance(48 * HOUR + 1);
    const res = await accept(team.app, late);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('INVALID_INVITATION');
  });

  it('reenviar invalida el enlace anterior; si ya aceptó, 409', async () => {
    const team = await setupTeam(db());
    const { user } = (await invite(team)).json() as UserResponse;
    const first = lastInvitationToken(team.mail.sent);

    const resend = await team.admin.post(`/users/${user.id}/invitation`);
    await team.app.background.idle();
    expect(resend.statusCode).toBe(202);
    const second = lastInvitationToken(team.mail.sent);
    expect(second).not.toBe(first);
    expect((await accept(team.app, first)).statusCode).toBe(400);
    expect((await accept(team.app, second)).statusCode).toBe(204);

    const again = await team.admin.post(`/users/${user.id}/invitation`);
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('INVITATION_NOT_PENDING');
  });

  it('un token de recupero no sirve como invitación, ni al revés', async () => {
    const team = await setupTeam(db());
    await invite(team);
    const invitation = lastInvitationToken(team.mail.sent);
    const reset = await team.app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      headers: ORIGIN,
      payload: { token: invitation, password: OTHER_STRONG_PASSWORD },
    });
    expect(reset.json().error.code).toBe('INVALID_RESET_TOKEN');

    await team.app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      headers: ORIGIN,
      payload: { email: 'brenda@duwoh.test' },
    });
    await team.app.background.idle();
    const match = /\/restablecer\/(\S+)/.exec(team.mail.sent.at(-1)?.text ?? '');
    expect((await accept(team.app, match?.[1] ?? '')).json().error.code).toBe('INVALID_INVITATION');
  });

  it('un invitado pendiente no recibe email de recupero', async () => {
    const team = await setupTeam(db());
    await invite(team);
    const before = team.mail.sent.length;
    await team.app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      headers: ORIGIN,
      payload: { email: 'nuevo@duwoh.test' },
    });
    await team.app.background.idle();
    expect(team.mail.sent).toHaveLength(before);
  });

  it('el admin cambia el rol antes y después de que acepte', async () => {
    const team = await setupTeam(db());
    const { user } = (await invite(team)).json() as UserResponse;
    const before = await team.admin.patch(`/users/${user.id}`, { role: 'admin' });
    expect((before.json() as UserResponse).user.role).toBe('admin');
    await accept(team.app, lastInvitationToken(team.mail.sent));
    const after = await team.admin.patch(`/users/${user.id}`, { role: 'member' });
    expect((after.json() as UserResponse).user.role).toBe('member');
  });

  it('email duplicado (con otras mayúsculas): 409', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.post('/users', {
      email: 'BRENDA@duwoh.test',
      name: 'Otra',
      role: 'member',
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('EMAIL_TAKEN');
    const patch = await team.admin.patch(`/users/${team.users.aure.id}`, {
      email: 'Brenda@duwoh.test',
    });
    expect(patch.json().error.code).toBe('EMAIL_TAKEN');
  });
});

describe('gestión de usuarios', () => {
  it('desactivar revoca las sesiones del usuario', async () => {
    const team = await setupTeam(db());
    await team.admin.patch(`/users/${team.users.brenda.id}`, { isActive: false });
    const open = await db()
      .select()
      .from(sessions)
      .where(eq(sessions.userId, team.users.brenda.id));
    expect(open.every((session) => session.revokedAt !== null)).toBe(true);
    expect((await login(team.app, 'brenda@duwoh.test')).statusCode).toBe(401);
  });

  it('un admin no puede desactivarse ni quitarse el rol a sí mismo', async () => {
    const team = await setupTeam(db());
    const self = `/users/${team.users.martin.id}`;
    for (const payload of [{ isActive: false }, { role: 'member' }]) {
      const res = await team.admin.patch(self, payload);
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('SELF_CHANGE');
    }
    // A otro admin sí.
    const other = await team.admin.patch(`/users/${team.users.ema.id}`, { role: 'member' });
    expect(other.statusCode).toBe(200);
  });

  it('asignar proyectos desde el usuario o desde el proyecto da el mismo resultado', async () => {
    const team = await setupTeam(db());
    const a = await insertProject(db(), { name: 'A' });
    const b = await insertProject(db(), { name: 'B' });
    const res = await team.admin.put(`/users/${team.users.brenda.id}/projects`, {
      projectIds: [b.id, a.id, a.id],
    });
    expect((res.json() as UserResponse).user.projects.map((p) => p.name)).toEqual(['A', 'B']);

    await team.admin.put(`/projects/${a.id}/members`, { userIds: [team.users.aure.id] });
    const list = (await team.admin.get('/users')).json() as UserListResponse;
    const byEmail = (email: string) => list.users.find((u) => u.email === email)?.projects;
    expect(byEmail('brenda@duwoh.test')?.map((p) => p.name)).toEqual(['B']);
    expect(byEmail('aure@duwoh.test')?.map((p) => p.name)).toEqual(['A']);

    const missing = await team.admin.put(`/users/${team.users.brenda.id}/projects`, {
      projectIds: ['00000000-0000-4000-8000-000000000000'],
    });
    expect(missing.statusCode).toBe(400);
  });

  it('usuario inexistente: 404', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.patch('/users/00000000-0000-4000-8000-000000000000', {
      name: 'X',
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('GET /team', () => {
  it('para un member: solo id y nombre, sin pendientes ni inactivos', async () => {
    const team = await setupTeam(db());
    await invite(team);
    await createUser(db(), { email: 'baja@duwoh.test', name: 'Baja', isActive: false });
    const res = await team.brenda.get('/team');
    expect(res.statusCode).toBe(200);
    const { team: list } = res.json() as TeamResponse;
    expect(list.map((u) => u.name)).toEqual(['Aure', 'Brenda', 'Ema', 'Martin']);
    expect(Object.keys(list[0] ?? {}).sort()).toEqual(['id', 'name']);
  });
});
