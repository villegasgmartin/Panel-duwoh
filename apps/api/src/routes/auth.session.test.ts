import { beforeEach, describe, expect, it } from 'vitest';
import {
  ORIGIN,
  cookiesOf,
  createFakeMailer,
  createTestClock,
  createUser,
  login,
  me,
  refresh,
} from '../../test/auth-helpers.js';
import { buildTestApp, useTestDb } from '../../test/helpers.js';
import { sessions, users } from '../db/schema/index.js';
import { HOUR, MINUTE } from '../lib/tokens.js';

const database = useTestDb();
let time: ReturnType<typeof createTestClock>;

async function setup() {
  time = createTestClock();
  return buildTestApp({
    db: database.db,
    clock: time.clock,
    mailer: createFakeMailer().mailer,
  });
}

beforeEach(async () => {
  await createUser(database.db);
});

describe('POST /auth/login', () => {
  it('con credenciales correctas deja las cookies y crea la sesión', async () => {
    const app = await setup();
    const res = await login(app);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      user: { id: expect.any(String), email: 'martin@duwoh.test', name: 'Martin', role: 'admin' },
    });

    const byName = Object.fromEntries(res.cookies.map((c) => [c.name, c]));
    for (const name of ['duwoh_access', 'duwoh_refresh']) {
      expect(byName[name]).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
    }
    expect(byName['duwoh_refresh']?.path).toBe('/auth');
    expect(res.body).not.toContain('passwordHash');

    const rows = await database.db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect((rows[0]?.expiresAt.getTime() ?? 0) - time.clock().getTime()).toBe(8 * HOUR);
  });

  it('normaliza el email', async () => {
    const app = await setup();
    expect((await login(app, '  MARTIN@Duwoh.test ')).statusCode).toBe(200);
  });

  it('responde igual para contraseña incorrecta, email inexistente, inactivo y cuenta de Google', async () => {
    await createUser(database.db, { email: 'inactivo@duwoh.test', isActive: false });
    await createUser(database.db, { email: 'google@duwoh.test', password: null });
    const app = await setup();

    const attempts = [
      ['martin@duwoh.test', 'otra-clave-equivocada-99'],
      ['nadie@duwoh.test', 'caballo-correcto-bateria-grapa-71'],
      ['inactivo@duwoh.test', 'caballo-correcto-bateria-grapa-71'],
      ['google@duwoh.test', 'caballo-correcto-bateria-grapa-71'],
    ] as const;
    for (const [email, password] of attempts) {
      const res = await login(app, email, password);
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({
        error: { code: 'INVALID_CREDENTIALS', message: 'Email o contraseña incorrectos.' },
      });
      expect(res.cookies).toHaveLength(0);
    }
  });

  it('valida el body', async () => {
    const app = await setup();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: ORIGIN,
      payload: { email: 'no-es-email' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /me', () => {
  it('devuelve el usuario con una sesión válida', async () => {
    const app = await setup();
    const res = await me(app, cookiesOf(await login(app)));
    expect(res.statusCode).toBe(200);
    expect(res.json().user.email).toBe('martin@duwoh.test');
  });

  it('401 sin cookie o con el JWT alterado', async () => {
    const app = await setup();
    expect((await me(app, {})).statusCode).toBe(401);

    const cookies = cookiesOf(await login(app));
    const tampered = `${cookies['duwoh_access']?.slice(0, -2)}xx`;
    const res = await me(app, { duwoh_access: tampered });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHENTICATED');
  });

  it('el access token vence a los 15 minutos', async () => {
    const app = await setup();
    const cookies = cookiesOf(await login(app));
    time.advance(15 * MINUTE + 1000);
    expect((await me(app, cookies)).statusCode).toBe(401);
  });

  it('un usuario desactivado no puede usar la sesión que tenía abierta', async () => {
    const app = await setup();
    const cookies = cookiesOf(await login(app));
    await database.db.update(users).set({ isActive: false });
    expect((await me(app, cookies)).statusCode).toBe(401);
    expect((await refresh(app, cookies)).statusCode).toBe(401);
  });
});

describe('POST /auth/refresh', () => {
  it('rota el token: el nuevo sirve y el anterior ya no', async () => {
    const app = await setup();
    const first = cookiesOf(await login(app));

    time.advance(10 * MINUTE);
    const res = await refresh(app, first);
    expect(res.statusCode).toBe(200);
    const second = cookiesOf(res);
    expect(second['duwoh_refresh']).not.toBe(first['duwoh_refresh']);
    expect((await me(app, second)).statusCode).toBe(200);

    time.advance(10 * MINUTE);
    expect((await refresh(app, second)).statusCode).toBe(200);
  });

  it('la sesión vence a las 8 h del login aunque haya actividad', async () => {
    const app = await setup();
    let cookies = cookiesOf(await login(app));

    // Refresca cada 10 min durante casi 8 h: nunca se corta antes de tiempo.
    for (let elapsed = 10 * MINUTE; elapsed < 8 * HOUR; elapsed += 10 * MINUTE) {
      time.advance(10 * MINUTE);
      const res = await refresh(app, cookies);
      expect(res.statusCode).toBe(200);
      cookies = { ...cookies, ...cookiesOf(res) };
    }
    expect((await me(app, cookies)).statusCode).toBe(200);

    time.advance(10 * MINUTE); // 8 h
    expect((await refresh(app, cookies)).statusCode).toBe(401);
    expect((await me(app, cookies)).statusCode).toBe(401);
  });

  it('reusar un refresh token ya rotado revoca todas las sesiones del usuario', async () => {
    const app = await setup();
    const stolen = cookiesOf(await login(app));
    const otherDevice = cookiesOf(await login(app));

    const rotated = cookiesOf(await refresh(app, stolen));
    time.advance(31_000);

    const reuse = await refresh(app, stolen);
    expect(reuse.statusCode).toBe(401);
    expect(reuse.json().error.code).toBe('SESSION_REVOKED');

    expect((await me(app, rotated)).statusCode).toBe(401);
    expect((await me(app, otherDevice)).statusCode).toBe(401);
    const open = await database.db.select().from(sessions);
    expect(open.every((s) => s.revokedAt !== null)).toBe(true);
  });

  it('dentro de los 30 s de gracia (dos pestañas) responde SESSION_STALE sin revocar', async () => {
    const app = await setup();
    const tabA = cookiesOf(await login(app));
    const rotated = cookiesOf(await refresh(app, tabA));

    time.advance(5_000);
    const late = await refresh(app, tabA);
    expect(late.statusCode).toBe(401);
    expect(late.json().error.code).toBe('SESSION_STALE');
    expect(late.cookies).toHaveLength(0);
    expect((await me(app, rotated)).statusCode).toBe(200);
  });

  it('un token de dos rotaciones atrás (varias pestañas) da 401 sin revocar nada', async () => {
    const app = await setup();
    const t0 = cookiesOf(await login(app));
    const t1 = { ...t0, ...cookiesOf(await refresh(app, t0)) };
    const t2 = { ...t1, ...cookiesOf(await refresh(app, t1)) };

    time.advance(60_000);
    const old = await refresh(app, t0);
    expect(old.statusCode).toBe(401);
    expect(old.json().error.code).toBe('SESSION_STALE');
    expect(old.cookies).toHaveLength(0);
    expect((await me(app, t2)).statusCode).toBe(200);
    expect((await refresh(app, t2)).statusCode).toBe(200);
  });

  it('un secreto inventado con un id de sesión real no revoca nada', async () => {
    const app = await setup();
    const cookies = cookiesOf(await login(app));
    const sessionId = cookies['duwoh_refresh']?.split('.')[0] ?? '';
    const forged = await refresh(app, {
      duwoh_refresh: `${sessionId}.secreto-inventado-por-un-atacante-0000`,
    });
    expect(forged.statusCode).toBe(401);
    expect((await me(app, cookies)).statusCode).toBe(200);
    expect((await refresh(app, cookies)).statusCode).toBe(200);
  });

  it('sin cookie o con un token mal formado: 401', async () => {
    const app = await setup();
    expect((await refresh(app, {})).statusCode).toBe(401);
    expect((await refresh(app, { duwoh_refresh: 'basura' })).statusCode).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('revoca la sesión: el access token deja de servir enseguida', async () => {
    const app = await setup();
    const cookies = cookiesOf(await login(app));
    const res = await app.inject({ method: 'POST', url: '/auth/logout', headers: ORIGIN, cookies });
    expect(res.statusCode).toBe(204);
    expect(res.cookies.map((c) => [c.name, c.value])).toEqual([
      ['duwoh_access', ''],
      ['duwoh_refresh', ''],
    ]);
    expect((await me(app, cookies)).statusCode).toBe(401);
    expect((await refresh(app, cookies)).statusCode).toBe(401);
  });

  it('con el access vencido revoca usando el refresh token', async () => {
    const app = await setup();
    const cookies = cookiesOf(await login(app));
    time.advance(20 * MINUTE);
    await app.inject({ method: 'POST', url: '/auth/logout', headers: ORIGIN, cookies });
    const [session] = await database.db.select().from(sessions);
    expect(session?.revokedAt).not.toBeNull();
  });

  it('sin sesión responde 204', async () => {
    const app = await setup();
    const res = await app.inject({ method: 'POST', url: '/auth/logout', headers: ORIGIN });
    expect(res.statusCode).toBe(204);
  });
});

describe('CSRF', () => {
  it('POST sin Origin o con otro origen: 403', async () => {
    const app = await setup();
    const payload = { email: 'martin@duwoh.test', password: 'caballo-correcto-bateria-grapa-71' };
    const without = await app.inject({ method: 'POST', url: '/auth/login', payload });
    expect(without.statusCode).toBe(403);
    expect(without.json().error.code).toBe('FORBIDDEN_ORIGIN');

    const evil = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { origin: 'https://evil.example.com' },
      payload,
    });
    expect(evil.statusCode).toBe(403);
  });
});
