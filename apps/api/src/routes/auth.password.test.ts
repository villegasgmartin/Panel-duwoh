import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  ORIGIN,
  OTHER_STRONG_PASSWORD,
  STRONG_PASSWORD,
  cookiesOf,
  createFakeMailer,
  createTestClock,
  createUser,
  login,
  me,
} from '../../test/auth-helpers.js';
import { buildTestApp, testConfig, useTestDb } from '../../test/helpers.js';
import type { App } from '../app.js';
import { passwordResetTokens, users } from '../db/schema/index.js';
import { MINUTE } from '../lib/tokens.js';

const database = useTestDb();

async function setup() {
  const time = createTestClock();
  const mail = createFakeMailer();
  const app = await buildTestApp({ db: database.db, clock: time.clock, mailer: mail.mailer });
  return { app, time, mail };
}

/** Pide el recupero y espera el trabajo en segundo plano (token + email). */
async function forgot(app: App, email: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/forgot-password',
    headers: ORIGIN,
    payload: { email },
  });
  await app.background.idle();
  return res;
}

const reset = (app: App, token: string, password = OTHER_STRONG_PASSWORD) =>
  app.inject({
    method: 'POST',
    url: '/auth/reset-password',
    headers: ORIGIN,
    payload: { token, password },
  });

describe('POST /auth/forgot-password', () => {
  it('manda un email con el enlace a WEB_ORIGIN/restablecer/<token>', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    const res = await forgot(app, 'Martin@duwoh.test');
    expect(res.statusCode).toBe(202);
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]?.to).toBe('martin@duwoh.test');
    expect(mail.sent[0]?.text).toContain(`${testConfig.webOrigin}/restablecer/`);
    expect(mail.sent[0]?.text).toContain('15 minutos');

    // En la base solo queda el hash.
    const [row] = await database.db.select().from(passwordResetTokens);
    expect(row?.tokenHash).not.toBe(mail.lastResetToken());
  });

  it('email inexistente, inactivo o cuenta de Google: la misma respuesta y ningún email', async () => {
    await createUser(database.db, { email: 'inactivo@duwoh.test', isActive: false });
    await createUser(database.db, { email: 'google@duwoh.test', password: null });
    const { app, mail } = await setup();
    const existing = await createUser(database.db, { email: 'martin@duwoh.test' });
    const reference = await forgot(app, existing.email);
    mail.sent.length = 0;

    for (const email of ['nadie@duwoh.test', 'inactivo@duwoh.test', 'google@duwoh.test']) {
      const res = await forgot(app, email);
      expect(res.statusCode).toBe(reference.statusCode);
      expect(res.body).toBe(reference.body);
    }
    expect(mail.sent).toHaveLength(0);
  });
});

describe('tiempo de respuesta del recupero', () => {
  it('responde sin esperar a crear el token ni a mandar el email', async () => {
    await createUser(database.db);
    let release = () => {};
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    const sent: string[] = [];
    const app = await buildTestApp({
      db: database.db,
      mailer: {
        send: async (message) => {
          await blocked;
          sent.push(message.to);
        },
      },
    });
    const res = await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      headers: ORIGIN,
      payload: { email: 'martin@duwoh.test' },
    });
    expect(res.statusCode).toBe(202);
    expect(sent).toHaveLength(0);
    release();
    await app.background.idle();
    expect(sent).toEqual(['martin@duwoh.test']);
  });
});

describe('POST /auth/reset-password', () => {
  it('cambia la contraseña y revoca todas las sesiones abiertas', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    const sessionA = cookiesOf(await login(app));
    const sessionB = cookiesOf(await login(app));

    await forgot(app, 'martin@duwoh.test');
    const res = await reset(app, mail.lastResetToken());
    expect(res.statusCode).toBe(204);

    expect((await me(app, sessionA)).statusCode).toBe(401);
    expect((await me(app, sessionB)).statusCode).toBe(401);
    expect((await login(app, 'martin@duwoh.test', STRONG_PASSWORD)).statusCode).toBe(401);
    expect((await login(app, 'martin@duwoh.test', OTHER_STRONG_PASSWORD)).statusCode).toBe(200);
  });

  it('el token es de un solo uso', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    await forgot(app, 'martin@duwoh.test');
    const token = mail.lastResetToken();
    expect((await reset(app, token)).statusCode).toBe(204);
    const again = await reset(app, token, 'otra-frase-larga-y-rara-53');
    expect(again.statusCode).toBe(400);
    expect(again.json().error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('el token vence a los 15 minutos', async () => {
    await createUser(database.db);
    const { app, time, mail } = await setup();
    await forgot(app, 'martin@duwoh.test');
    time.advance(15 * MINUTE);
    const res = await reset(app, mail.lastResetToken());
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('pedir un enlace nuevo invalida el anterior', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    await forgot(app, 'martin@duwoh.test');
    const first = mail.lastResetToken();
    await forgot(app, 'martin@duwoh.test');
    expect((await reset(app, first)).statusCode).toBe(400);
    expect((await reset(app, mail.lastResetToken())).statusCode).toBe(204);
  });

  it('rechaza contraseñas débiles sin consumir el token', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    await forgot(app, 'martin@duwoh.test');
    const token = mail.lastResetToken();

    const weak = await reset(app, token, 'password1234');
    expect(weak.statusCode).toBe(400);
    expect(weak.json().error.code).toBe('WEAK_PASSWORD');
    const [row] = await database.db.select().from(passwordResetTokens);
    expect(row?.usedAt).toBeNull();
    expect((await reset(app, token)).statusCode).toBe(204);
  });

  it('token inventado: 400 INVALID_RESET_TOKEN', async () => {
    const { app } = await setup();
    const res = await reset(app, 'token-que-no-existe-en-ningun-lado');
    expect(res.json().error.code).toBe('INVALID_RESET_TOKEN');
  });
});

describe('PATCH /me/password', () => {
  const change = (
    app: App,
    cookies: Record<string, string>,
    currentPassword: string,
    newPassword: string,
  ) =>
    app.inject({
      method: 'PATCH',
      url: '/me/password',
      headers: ORIGIN,
      cookies,
      payload: { currentPassword, newPassword },
    });

  it('exige la contraseña actual', async () => {
    await createUser(database.db);
    const { app } = await setup();
    const cookies = cookiesOf(await login(app));
    const res = await change(app, cookies, 'no-es-la-actual-42', OTHER_STRONG_PASSWORD);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('INVALID_CREDENTIALS');
  });

  it('cambia la contraseña, revoca las otras sesiones y mantiene la actual', async () => {
    await createUser(database.db);
    const { app } = await setup();
    const current = cookiesOf(await login(app));
    const other = cookiesOf(await login(app));

    const res = await change(app, current, STRONG_PASSWORD, OTHER_STRONG_PASSWORD);
    expect(res.statusCode).toBe(204);
    expect((await me(app, current)).statusCode).toBe(200);
    expect((await me(app, other)).statusCode).toBe(401);
    expect((await login(app, 'martin@duwoh.test', OTHER_STRONG_PASSWORD)).statusCode).toBe(200);
  });

  it('rechaza contraseñas débiles o que contienen datos del usuario', async () => {
    await createUser(database.db);
    const { app } = await setup();
    const cookies = cookiesOf(await login(app));
    for (const weak of ['password1234', 'martin@duwoh.test']) {
      const res = await change(app, cookies, STRONG_PASSWORD, weak);
      expect(res.json().error.code).toBe('WEAK_PASSWORD');
    }
  });

  it('cuenta de Google: 400 GOOGLE_ACCOUNT', async () => {
    const user = await createUser(database.db);
    const { app } = await setup();
    const cookies = cookiesOf(await login(app));
    // Simula una cuenta que pasó a ser de Google (sin contraseña) con la sesión abierta.
    await database.db.update(users).set({ passwordHash: null }).where(eq(users.id, user.id));
    const res = await change(app, cookies, STRONG_PASSWORD, OTHER_STRONG_PASSWORD);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('GOOGLE_ACCOUNT');
  });

  it('al sexto intento con la contraseña actual equivocada en 15 min responde 429', async () => {
    await createUser(database.db);
    const { app } = await setup();
    const cookies = cookiesOf(await login(app));
    for (let i = 0; i < 5; i++) {
      const res = await change(app, cookies, `equivocada-numero-${i}`, OTHER_STRONG_PASSWORD);
      expect(res.json().error.code).toBe('INVALID_CREDENTIALS');
    }
    const blocked = await change(app, cookies, STRONG_PASSWORD, OTHER_STRONG_PASSWORD);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
  });

  it('sin sesión: 401', async () => {
    const { app } = await setup();
    const res = await change(app, {}, STRONG_PASSWORD, OTHER_STRONG_PASSWORD);
    expect(res.statusCode).toBe(401);
  });
});
