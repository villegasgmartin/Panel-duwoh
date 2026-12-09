import type { Database } from '../src/db/client.js';
import {
  insertClient,
  insertProject,
  insertTask,
  setupTeam,
  type TestClient,
} from './resource-helpers.js';

/**
 * Escenario: Brenda (member) está en el proyecto "Mío" del cliente "Suyo". El proyecto "Ajeno",
 * del cliente "Otro", no es de ella.
 */
export async function scenario(db: Database) {
  const team = await setupTeam(db);
  const mine = await insertClient(db, {
    name: 'Suyo',
    taxId: '20123456786',
    notes: 'debe 2 meses',
    phone: '+54 11 5555',
    lastPaymentDate: '2026-11-01',
    domains: ['suyo.com'],
  });
  const other = await insertClient(db, { name: 'Otro', domains: ['otro.com'] });
  const myProject = await insertProject(db, {
    name: 'Mío',
    clientId: mine.id,
    members: [team.users.brenda.id],
  });
  const otherProject = await insertProject(db, { name: 'Ajeno', clientId: other.id });
  const myTask = await insertTask(db, {
    projectId: myProject.id,
    createdBy: team.users.martin.id,
  });
  const otherTask = await insertTask(db, {
    projectId: otherProject.id,
    createdBy: team.users.martin.id,
  });
  return { ...team, mine, other, myProject, otherProject, myTask, otherTask };
}

export type Scenario = Awaited<ReturnType<typeof scenario>>;
export type Call = [
  label: string,
  run: (as: TestClient, s: Scenario) => ReturnType<TestClient['get']>,
];

/** Un uuid que no existe, para los endpoints de recursos sin fila en el escenario. */
const SOME_ID = '00000000-0000-4000-8000-000000000000';

/** Todos los endpoints de recursos. */
export const ALL_ENDPOINTS: Call[] = [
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
  [
    'PUT /projects/:id/viewers',
    (as, s) => as.put(`/projects/${s.myProject.id}/viewers`, { userIds: [] }),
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
  ['GET /tasks/:id/comments', (as, s) => as.get(`/tasks/${s.myTask.id}/comments`)],
  [
    'POST /tasks/:id/comments',
    (as, s) => as.post(`/tasks/${s.myTask.id}/comments`, { body: 'Hola' }),
  ],
  ['PATCH /comments/:id', (as) => as.patch(`/comments/${SOME_ID}`, { body: 'Hola' })],
  ['DELETE /comments/:id', (as) => as.del(`/comments/${SOME_ID}`)],
  ['GET /tasks/:id/attachments', (as, s) => as.get(`/tasks/${s.myTask.id}/attachments`)],
  [
    'POST /tasks/:id/attachments/signature',
    (as, s) => as.post(`/tasks/${s.myTask.id}/attachments/signature`),
  ],
  ['POST /tasks/:id/attachments', (as, s) => as.post(`/tasks/${s.myTask.id}/attachments`, {})],
  ['DELETE /attachments/:id', (as) => as.del(`/attachments/${SOME_ID}`)],
  ['GET /timer', (as) => as.get('/timer')],
  ['POST /tasks/:id/timer/start', (as, s) => as.post(`/tasks/${s.myTask.id}/timer/start`)],
  ['POST /timer/pause', (as) => as.post('/timer/pause')],
  ['GET /tasks/:id/time-entries', (as, s) => as.get(`/tasks/${s.myTask.id}/time-entries`)],
  ['POST /tasks/:id/time-entries', (as, s) => as.post(`/tasks/${s.myTask.id}/time-entries`, {})],
  ['PATCH /time-entries/:id', (as) => as.patch(`/time-entries/${SOME_ID}`, {})],
  ['DELETE /time-entries/:id', (as) => as.del(`/time-entries/${SOME_ID}`)],
  ['GET /time-report', (as) => as.get('/time-report')],
];
