import type { TaskStatus } from '@duwoh/shared';
import type { App } from '../src/app.js';
import type { ImageStorage } from '../src/lib/cloudinary.js';
import type { Database } from '../src/db/client.js';
import { clientDomains, clients, projectMembers, projects, tasks } from '../src/db/schema/index.js';
import {
  ORIGIN,
  cookiesOf,
  createFakeMailer,
  createTestClock,
  createUser,
  login,
} from './auth-helpers.js';
import { buildTestApp } from './helpers.js';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Cliente HTTP de tests con la sesión de un usuario (o sin sesión). */
export function client(app: App, cookies: Record<string, string> = {}) {
  const call = (method: Method, url: string, payload?: unknown) =>
    app.inject({
      method,
      url,
      cookies,
      headers: ORIGIN,
      ...(payload !== undefined && { payload: payload as object }),
    });
  return {
    get: (url: string) => call('GET', url),
    post: (url: string, payload: unknown = {}) => call('POST', url, payload),
    patch: (url: string, payload: unknown = {}) => call('PATCH', url, payload),
    put: (url: string, payload: unknown = {}) => call('PUT', url, payload),
    del: (url: string) => call('DELETE', url),
  };
}
export type TestClient = ReturnType<typeof client>;

async function signIn(app: App, email: string) {
  const res = await login(app, email);
  if (res.statusCode !== 200) throw new Error(`login de ${email}: ${res.statusCode}`);
  return client(app, cookiesOf(res));
}

/**
 * Equipo de tests: dos admins (Martin, Ema) y dos members (Brenda, Aure), con sesión iniciada.
 */
export async function setupTeam(db: Database, options: { images?: ImageStorage } = {}) {
  const time = createTestClock();
  const mail = createFakeMailer();
  const app = await buildTestApp({
    db,
    clock: time.clock,
    mailer: mail.mailer,
    images: options.images,
  });
  const users = {
    martin: await createUser(db, { email: 'martin@duwoh.test', name: 'Martin', role: 'admin' }),
    ema: await createUser(db, { email: 'ema@duwoh.test', name: 'Ema', role: 'admin' }),
    brenda: await createUser(db, { email: 'brenda@duwoh.test', name: 'Brenda', role: 'member' }),
    aure: await createUser(db, { email: 'aure@duwoh.test', name: 'Aure', role: 'member' }),
  };
  return {
    app,
    time,
    mail,
    users,
    anonymous: client(app),
    admin: await signIn(app, 'martin@duwoh.test'),
    brenda: await signIn(app, 'brenda@duwoh.test'),
    aure: await signIn(app, 'aure@duwoh.test'),
  };
}

export async function insertClient(
  db: Database,
  data: Partial<typeof clients.$inferInsert> & { domains?: string[] } = {},
) {
  const { domains = [], ...values } = data;
  const [row] = await db
    .insert(clients)
    .values({ name: 'Cliente', ...values })
    .returning();
  if (!row) throw new Error('no se pudo crear el cliente');
  if (domains.length > 0) {
    await db
      .insert(clientDomains)
      .values(domains.map((domain, i) => ({ clientId: row.id, domain, isPrimary: i === 0 })));
  }
  return row;
}

export async function insertProject(
  db: Database,
  data: Partial<typeof projects.$inferInsert> & { members?: string[] } = {},
) {
  const { members = [], ...values } = data;
  const [row] = await db
    .insert(projects)
    .values({ name: 'Proyecto', ...values })
    .returning();
  if (!row) throw new Error('no se pudo crear el proyecto');
  if (members.length > 0) {
    await db
      .insert(projectMembers)
      .values(members.map((userId) => ({ projectId: row.id, userId })));
  }
  return row;
}

export async function insertTask(
  db: Database,
  data: {
    projectId: string;
    createdBy: string;
    title?: string;
    status?: TaskStatus;
    position?: number;
    assigneeId?: string | null;
  },
) {
  const [row] = await db
    .insert(tasks)
    .values({ title: 'Tarea', position: 0, ...data })
    .returning();
  if (!row) throw new Error('no se pudo crear la tarea');
  return row;
}
