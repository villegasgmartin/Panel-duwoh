import { Writable } from 'node:stream';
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
  refresh,
} from '../../test/auth-helpers.js';
import { buildTestApp, useTestDb } from '../../test/helpers.js';
import { MINUTE } from '../lib/tokens.js';

const database = useTestDb();

async function setup(logStream?: Writable) {
  const time = createTestClock();
  const mail = createFakeMailer();
  const app = await buildTestApp({
    db: database.db,
    clock: time.clock,
    mailer: mail.mailer,
    ...(logStream ? { logStream } : {}),
  });
  return { app, time, mail };
}

describe('límite de intentos de login', () => {
  it('al sexto intento fallido en 15 min responde 429, aunque la contraseña sea correcta', async () => {
    await createUser(database.db);
    const { app } = await setup();
    for (let i = 0; i < 5; i++) {
      expect((await login(app, 'martin@duwoh.test', 'equivocada-numero-' + i)).statusCode).toBe(
        401,
      );
    }
    const blocked = await login(app);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('otro email desde la misma IP no está bloqueado', async () => {
    await createUser(database.db);
    await createUser(database.db, { email: 'ema@duwoh.test', name: 'Ema' });
    const { app } = await setup();
    for (let i = 0; i < 5; i++) await login(app, 'martin@duwoh.test', 'equivocada-' + i);
    expect((await login(app, 'ema@duwoh.test')).statusCode).toBe(200);
  });

  it('pasados 15 minutos vuelve a permitir', async () => {
    await createUser(database.db);
    const { app, time } = await setup();
    for (let i = 0; i < 5; i++) await login(app, 'martin@duwoh.test', 'equivocada-' + i);
    time.advance(15 * MINUTE);
    expect((await login(app)).statusCode).toBe(200);
  });

  it('los logins correctos no cuentan', async () => {
    await createUser(database.db);
    const { app } = await setup();
    for (let i = 0; i < 6; i++) expect((await login(app)).statusCode).toBe(200);
  });

  it('con TRUST_PROXY_HOPS=0, cambiar X-Forwarded-For no saltea el límite', async () => {
    await createUser(database.db);
    const { app } = await setup();
    const attempt = (i: number) =>
      app.inject({
        method: 'POST',
        url: '/auth/login',
        headers: { ...ORIGIN, 'x-forwarded-for': `203.0.113.${i}` },
        payload: { email: 'martin@duwoh.test', password: 'equivocada-' + i },
      });
    for (let i = 0; i < 5; i++) await attempt(i);
    expect((await attempt(99)).statusCode).toBe(429);
  });
});

describe('límite de pedidos de recupero', () => {
  it('al sexto pedido en 15 min responde 429 y no manda más emails', async () => {
    await createUser(database.db);
    const { app, mail } = await setup();
    const forgot = () =>
      app.inject({
        method: 'POST',
        url: '/auth/forgot-password',
        headers: ORIGIN,
        payload: { email: 'martin@duwoh.test' },
      });
    for (let i = 0; i < 5; i++) expect((await forgot()).statusCode).toBe(202);
    expect((await forgot()).statusCode).toBe(429);
    expect(mail.sent).toHaveLength(5);
  });
});

describe('logs', () => {
  it('no incluyen contraseñas, refresh tokens ni tokens de recupero', async () => {
    await createUser(database.db);
    let output = '';
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        output += chunk.toString();
        done();
      },
    });
    const { app, mail } = await setup(stream);

    const cookies = cookiesOf(await login(app));
    await refresh(app, cookies);
    await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      headers: ORIGIN,
      payload: { email: 'martin@duwoh.test' },
    });
    const resetToken = mail.lastResetToken();
    await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      headers: ORIGIN,
      payload: { token: resetToken, password: OTHER_STRONG_PASSWORD },
    });

    expect(output.length).toBeGreaterThan(0);
    for (const secret of [
      STRONG_PASSWORD,
      OTHER_STRONG_PASSWORD,
      resetToken,
      cookies['duwoh_refresh'] ?? 'x',
      cookies['duwoh_access'] ?? 'x',
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});
