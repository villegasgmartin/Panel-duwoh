import type { ClientListResponse, ProjectListResponse, TaskListResponse } from '@duwoh/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../test/helpers.js';
import {
  insertClient,
  insertProject,
  insertTask,
  setupTeam,
  type TestClient,
} from '../../test/resource-helpers.js';
import { projects } from '../db/schema/index.js';

const database = useTestDb();
const db = () => database.db;

/**
 * Escenario: Brenda (member) está en el proyecto "Mío" del cliente "Suyo". El proyecto "Ajeno",
 * del cliente "Otro", no es de ella.
 */
async function scenario() {
  const team = await setupTeam(db());
  const mine = await insertClient(db(), {
    name: 'Suyo',
    taxId: '20123456786',
    notes: 'debe 2 meses',
    phone: '+54 11 5555',
    lastPaymentDate: '2026-11-01',
    domains: ['suyo.com'],
  });
  const other = await insertClient(db(), { name: 'Otro', domains: ['otro.com'] });
  const myProject = await insertProject(db(), {
    name: 'Mío',
    clientId: mine.id,
    members: [team.users.brenda.id],
  });
  const otherProject = await insertProject(db(), { name: 'Ajeno', clientId: other.id });
  const myTask = await insertTask(db(), {
    projectId: myProject.id,
    createdBy: team.users.martin.id,
  });
  const otherTask = await insertTask(db(), {
    projectId: otherProject.id,
    createdBy: team.users.martin.id,
  });
  return { ...team, mine, other, myProject, otherProject, myTask, otherTask };
}

type Scenario = Awaited<ReturnType<typeof scenario>>;
type Call = [label: string, run: (as: TestClient, s: Scenario) => ReturnType<TestClient['get']>];

/** Todos los endpoints de recursos. */
const ALL_ENDPOINTS: Call[] = [
  ['GET /users', (as) => as.get('/users')],
  ['POST /users', (as) => as.post('/users', { email: 'x@duwoh.test', name: 'X', role: 'member' })],
  ['POST /users/:id/invitation', (as, s) => as.post(`/users/${s.users.aure.id}/invitation`)],
  ['PATCH /users/:id', (as, s) => as.patch(`/users/${s.users.aure.id}`, { name: 'Aurelia' })],
  [
    'PUT /users/:id/projects',
    (as, s) => as.put(`/users/${s.users.aure.id}/projects`, { projectIds: [] }),
  ],
  ['GET /team', (as) => as.get('/team')],
  ['GET /clients', (as) => as.get('/clients')],
  ['GET /clients/:id', (as, s) => as.get(`/clients/${s.mine.id}`)],
  ['POST /clients', (as) => as.post('/clients', { name: 'Nuevo' })],
  ['PATCH /clients/:id', (as, s) => as.patch(`/clients/${s.mine.id}`, { name: 'Cambio' })],
  ['GET /projects', (as) => as.get('/projects')],
  ['GET /projects/:id', (as, s) => as.get(`/projects/${s.myProject.id}`)],
  ['POST /projects', (as) => as.post('/projects', { name: 'Nuevo' })],
  ['PATCH /projects/:id', (as, s) => as.patch(`/projects/${s.myProject.id}`, { name: 'Cambio' })],
  [
    'PUT /projects/:id/members',
    (as, s) => as.put(`/projects/${s.myProject.id}/members`, { userIds: [] }),
  ],
  ['GET /tasks', (as) => as.get('/tasks')],
  ['GET /projects/:id/tasks', (as, s) => as.get(`/projects/${s.myProject.id}/tasks`)],
  [
    'POST /projects/:id/tasks',
    (as, s) => as.post(`/projects/${s.myProject.id}/tasks`, { title: 'X' }),
  ],
  ['PATCH /tasks/:id', (as, s) => as.patch(`/tasks/${s.myTask.id}`, { title: 'X' })],
  ['DELETE /tasks/:id', (as, s) => as.del(`/tasks/${s.myTask.id}`)],
  [
    'PATCH /tasks/order',
    (as, s) =>
      as.patch('/tasks/order', { items: [{ id: s.myTask.id, status: 'pendiente', position: 1 }] }),
  ],
];

const ADMIN_ONLY: Call[] = [
  ['GET /users', (as) => as.get('/users')],
  ['POST /users', (as) => as.post('/users', { email: 'x@duwoh.test', name: 'X', role: 'member' })],
  ['POST /users/:id/invitation', (as, s) => as.post(`/users/${s.users.aure.id}/invitation`)],
  ['PATCH /users/:id', (as, s) => as.patch(`/users/${s.users.brenda.id}`, { role: 'admin' })],
  [
    'PUT /users/:id/projects',
    (as, s) => as.put(`/users/${s.users.brenda.id}/projects`, { projectIds: [s.otherProject.id] }),
  ],
  ['POST /clients', (as) => as.post('/clients', { name: 'Nuevo' })],
  ['PATCH /clients/:id', (as, s) => as.patch(`/clients/${s.mine.id}`, { name: 'Cambio' })],
  ['POST /projects', (as) => as.post('/projects', { name: 'Nuevo' })],
  [
    'PUT /projects/:id/members',
    (as, s) => as.put(`/projects/${s.myProject.id}/members`, { userIds: [s.users.brenda.id] }),
  ],
  [
    'PATCH /projects/:id con clientId',
    (as, s) => as.patch(`/projects/${s.myProject.id}`, { clientId: s.other.id }),
  ],
  [
    'PATCH /projects/:id con archived',
    (as, s) => as.patch(`/projects/${s.myProject.id}`, { archived: true }),
  ],
  [
    'PATCH /projects/:id con logoUrl',
    (as, s) => as.patch(`/projects/${s.myProject.id}`, { logoUrl: 'https://x.com/a.png' }),
  ],
  ['GET /clients?status=', (as) => as.get('/clients?status=activo')],
];

const OUT_OF_SCOPE: Call[] = [
  ['GET /clients/:id', (as, s) => as.get(`/clients/${s.other.id}`)],
  ['GET /projects/:id', (as, s) => as.get(`/projects/${s.otherProject.id}`)],
  ['PATCH /projects/:id', (as, s) => as.patch(`/projects/${s.otherProject.id}`, { name: 'X' })],
  ['GET /projects/:id/tasks', (as, s) => as.get(`/projects/${s.otherProject.id}/tasks`)],
  [
    'POST /projects/:id/tasks',
    (as, s) => as.post(`/projects/${s.otherProject.id}/tasks`, { title: 'X' }),
  ],
  ['PATCH /tasks/:id', (as, s) => as.patch(`/tasks/${s.otherTask.id}`, { title: 'X' })],
  ['DELETE /tasks/:id', (as, s) => as.del(`/tasks/${s.otherTask.id}`)],
  [
    'PATCH /tasks/order con una tarea ajena',
    (as, s) =>
      as.patch('/tasks/order', {
        items: [
          { id: s.myTask.id, status: 'pendiente', position: 1 },
          { id: s.otherTask.id, status: 'pendiente', position: 2 },
        ],
      }),
  ],
];

describe('permisos de recursos', () => {
  it.each(ALL_ENDPOINTS)('%s sin sesión: 401', async (_label, run) => {
    const s = await scenario();
    const res = await run(s.anonymous, s);
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHENTICATED');
  });

  it.each(ADMIN_ONLY)('%s como member: 403', async (_label, run) => {
    const s = await scenario();
    const res = await run(s.brenda, s);
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FORBIDDEN');
  });

  it.each(OUT_OF_SCOPE)('%s fuera de sus proyectos: 404', async (_label, run) => {
    const s = await scenario();
    const res = await run(s.brenda, s);
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('un lote de orden con una tarea ajena no mueve ninguna', async () => {
    const s = await scenario();
    await OUT_OF_SCOPE.at(-1)?.[1](s.brenda, s);
    const res = await s.admin.get(`/projects/${s.myProject.id}/tasks`);
    expect((res.json() as TaskListResponse).tasks[0]?.status).toBe('en_progreso');
  });

  it('ids que no son uuid: 404', async () => {
    const s = await scenario();
    for (const url of ['/clients/123', '/projects/abc', '/projects/abc/tasks']) {
      expect((await s.admin.get(url)).statusCode).toBe(404);
    }
    expect((await s.admin.patch('/tasks/nope', { title: 'X' })).statusCode).toBe(404);
  });

  it('member: los clientes de sus proyectos, con los campos limitados', async () => {
    const s = await scenario();
    const res = await s.brenda.get('/clients');
    expect(res.statusCode).toBe(200);
    const { clients } = res.json() as ClientListResponse;
    expect(clients).toHaveLength(1);
    const [client] = clients;
    expect(client).toEqual({
      view: 'limited',
      id: s.mine.id,
      name: 'Suyo',
      domains: [expect.objectContaining({ domain: 'suyo.com', isPrimary: true })],
      googleProfiles: [],
    });
    for (const field of ['taxId', 'notes', 'phone', 'lastPaymentDate', 'status', 'responsible']) {
      expect(client).not.toHaveProperty(field);
    }
    const detail = await s.brenda.get(`/clients/${s.mine.id}`);
    expect(detail.json().client).not.toHaveProperty('taxId');
  });

  it('member: solo sus proyectos y las tareas de esos proyectos', async () => {
    const s = await scenario();
    const projectList = (await s.brenda.get('/projects')).json() as ProjectListResponse;
    expect(projectList.projects.map((p) => p.name)).toEqual(['Mío']);
    const taskList = (await s.brenda.get('/tasks')).json() as TaskListResponse;
    expect(taskList.tasks.map((t) => t.id)).toEqual([s.myTask.id]);
    // Aure no está en ningún proyecto.
    expect(((await s.aure.get('/projects')).json() as ProjectListResponse).projects).toEqual([]);
    expect(((await s.aure.get('/clients')).json() as ClientListResponse).clients).toEqual([]);
  });

  it('admin: ve todo, y los archivados solo con ?archived=true', async () => {
    const s = await scenario();
    await db()
      .update(projects)
      .set({ archivedAt: new Date() })
      .where(eq(projects.id, s.otherProject.id));
    const clients = (await s.admin.get('/clients')).json() as ClientListResponse;
    expect(clients.clients.map((c) => c.name)).toEqual(['Otro', 'Suyo']);
    expect(clients.clients.every((c) => c.view === 'full')).toBe(true);
    const active = (await s.admin.get('/projects')).json() as ProjectListResponse;
    expect(active.projects.map((p) => p.name)).toEqual(['Mío']);
    const all = (await s.admin.get('/projects?archived=true')).json() as ProjectListResponse;
    expect(all.projects.map((p) => p.name)).toEqual(['Ajeno', 'Mío']);
    expect((await s.admin.get(`/projects/${s.otherProject.id}`)).statusCode).toBe(200);
  });

  it('proyecto archivado: el member asignado deja de verlo, con sus tareas y su cliente', async () => {
    const s = await scenario();
    await s.admin.patch(`/projects/${s.myProject.id}`, { archived: true });
    expect((await s.brenda.get(`/projects/${s.myProject.id}`)).statusCode).toBe(404);
    expect((await s.brenda.patch(`/tasks/${s.myTask.id}`, { title: 'X' })).statusCode).toBe(404);
    expect(((await s.brenda.get('/tasks')).json() as TaskListResponse).tasks).toEqual([]);
    expect(((await s.brenda.get('/clients')).json() as ClientListResponse).clients).toEqual([]);
    // Un member no puede pedir archivados.
    const res = (await s.brenda.get('/projects?archived=true')).json() as ProjectListResponse;
    expect(res.projects).toEqual([]);
  });

  it('usuario desactivado: su sesión abierta da 401 en los recursos', async () => {
    const s = await scenario();
    expect((await s.brenda.get('/projects')).statusCode).toBe(200);
    const res = await s.admin.patch(`/users/${s.users.brenda.id}`, { isActive: false });
    expect(res.statusCode).toBe(200);
    expect((await s.brenda.get('/projects')).statusCode).toBe(401);
  });

  it('cambiar el rol de un member a admin le da acceso inmediato', async () => {
    const s = await scenario();
    expect((await s.brenda.get('/users')).statusCode).toBe(403);
    await s.admin.patch(`/users/${s.users.brenda.id}`, { role: 'admin' });
    expect((await s.brenda.get('/users')).statusCode).toBe(200);
    expect((await s.brenda.get(`/projects/${s.otherProject.id}`)).statusCode).toBe(200);
  });
});
