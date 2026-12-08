import type { Role } from '@duwoh/shared';
import type { LightMyRequestResponse } from 'fastify';
import type { App } from '../src/app.js';
import type { Database } from '../src/db/client.js';
import { users } from '../src/db/schema/index.js';
import { hashPassword } from '../src/lib/password.js';
import type { MailMessage, Mailer } from '../src/lib/mailer.js';
import { testConfig } from './helpers.js';

export const STRONG_PASSWORD = 'caballo-correcto-bateria-grapa-71';
export const OTHER_STRONG_PASSWORD = 'nube-violeta-tranvia-espiral-38';
export const ORIGIN = { origin: testConfig.webOrigin };

/** Reloj de tests: arranca en una fecha fija y avanza a mano. */
export function createTestClock(start = new Date('2026-12-09T12:00:00Z')) {
  let now = start.getTime();
  return {
    clock: () => new Date(now),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

export function createFakeMailer() {
  const sent: MailMessage[] = [];
  const mailer: Mailer = {
    send: async (message) => {
      sent.push(message);
    },
  };
  /** Token del último enlace de recupero enviado. */
  const lastResetToken = () => {
    const match = /\/restablecer\/(\S+)/.exec(sent.at(-1)?.text ?? '');
    if (!match?.[1]) throw new Error('no se envió ningún enlace de recupero');
    return match[1];
  };
  return { mailer, sent, lastResetToken };
}

export async function createUser(
  db: Database,
  data: {
    email?: string;
    name?: string;
    password?: string | null;
    role?: Role;
    isActive?: boolean;
  } = {},
) {
  const password = data.password === undefined ? STRONG_PASSWORD : data.password;
  const [user] = await db
    .insert(users)
    .values({
      email: data.email ?? 'martin@duwoh.test',
      name: data.name ?? 'Martin',
      passwordHash: password === null ? null : await hashPassword(password),
      role: data.role ?? 'admin',
      isActive: data.isActive ?? true,
    })
    .returning();
  if (!user) throw new Error('no se pudo crear el usuario');
  return user;
}

/** Cookies con valor de una respuesta, listas para mandar en el próximo inject. */
export function cookiesOf(res: LightMyRequestResponse): Record<string, string> {
  return Object.fromEntries(
    res.cookies.filter((c) => c.value !== '').map((c) => [c.name, c.value]),
  );
}

export function login(app: App, email = 'martin@duwoh.test', password = STRONG_PASSWORD) {
  return app.inject({
    method: 'POST',
    url: '/auth/login',
    headers: ORIGIN,
    payload: { email, password },
  });
}

export function refresh(app: App, cookies: Record<string, string>) {
  return app.inject({ method: 'POST', url: '/auth/refresh', headers: ORIGIN, cookies });
}

export function me(app: App, cookies: Record<string, string>) {
  return app.inject({ method: 'GET', url: '/me', cookies });
}
