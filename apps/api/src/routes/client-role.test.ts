import type {
  PortalProjectDetailResponse,
  PortalProjectListResponse,
  ProjectResponse,
  TeamResponse,
  UserResponse,
} from '@duwoh/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  ORIGIN,
  OTHER_STRONG_PASSWORD,
  cookiesOf,
  createUser,
  login,
} from '../../test/auth-helpers.js';
import { ALL_ENDPOINTS, scenario } from '../../test/endpoints.js';
import { useTestDb } from '../../test/helpers.js';
import { client, insertProject, insertTask } from '../../test/resource-helpers.js';
import { projectMembers, projects } from '../db/schema/index.js';

const database = useTestDb();
const db = () => database.db;

/** El escenario de permisos más Carla (rol client), invitada al proyecto "Mío". */
async function withClient() {
  const s = await scenario(db());
  const carla = await createUser(db(), {
    email: 'carla@cliente.test',
    name: 'Carla',
    role: 'client',
  });
  const res = await s.admin.put(`/projects/${s.myProject.id}/viewers`, { userIds: [carla.id] });
  expect(res.statusCode).toBe(200);
  const carlaSession = client(s.app, cookiesOf(await login(s.app, 'carla@cliente.test')));
  return { ...s, carla, asCarla: carlaSession };
}

const portalList = async (as: { get: (url: string) => Promise<{ json: () => unknown }> }) =>
  ((await as.get('/portal/projects')).json() as PortalProjectListResponse).projects;

describe('rol client: permisos', () => {
  it.each(ALL_ENDPOINTS)('%s como client: 403', async (_label, run) => {
    const s = await withClient();
    const res = await run(s.asCarla, s);
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FORBIDDEN');
  });

  it('puede usar /me como cualquier usuario', async () => {
    const s = await withClient();
    const res = await s.asCarla.get('/me');
    expect(res.json().user).toMatchObject({ name: 'Carla', role: 'client' });
  });

  it('sin sesión: 401 en /portal', async () => {
    const s = await withClient();
    expect((await s.anonymous.get('/portal/projects')).statusCode).toBe(401);
    expect((await s.anonymous.get(`/portal/projects/${s.myProject.id}`)).statusCode).toBe(401);
  });

  it('client ve solo los proyectos a los que fue invitado y no archivados', async () => {
    const s = await withClient();
    expect((await portalList(s.asCarla)).map((p) => p.name)).toEqual(['Mío']);
    expect((await s.asCarla.get(`/portal/projects/${s.otherProject.id}`)).statusCode).toBe(404);
    await db()
      .update(projects)
      .set({ archivedAt: new Date() })
      .where(eq(projects.id, s.myProject.id));
    expect(await portalList(s.asCarla)).toEqual([]);
    expect((await s.asCarla.get(`/portal/projects/${s.myProject.id}`)).statusCode).toBe(404);
  });

  it('member ve sus proyectos y admin todos, para ver lo mismo que el cliente', async () => {
    const s = await withClient();
    expect((await portalList(s.brenda)).map((p) => p.name)).toEqual(['Mío']);
    expect((await portalList(s.admin)).map((p) => p.name)).toEqual(['Ajeno', 'Mío']);
    expect((await portalList(s.aure)).map((p) => p.name)).toEqual([]);
  });
});

describe('rol client: lo que ve', () => {
  it('las tareas tienen exactamente id, title, status y dueDate, y solo las visibles', async () => {
    const s = await withClient();
    const base = { projectId: s.myProject.id, createdBy: s.users.martin.id };
    const visible = await s.admin.post(`/projects/${s.myProject.id}/tasks`, {
      title: 'Diseño aprobado',
      description: 'interno: el cliente tardó en responder',
      checklist: [{ id: 'a', text: 'Consultar pago', done: false }],
      priority: 'alta',
      dueDate: '2026-12-20',
      assigneeId: s.users.brenda.id,
      visibleToClient: true,
    });
    expect(visible.json().task.visibleToClient).toBe(true);
    await insertTask(db(), { ...base, title: 'Interna' });

    const res = await s.asCarla.get(`/portal/projects/${s.myProject.id}`);
    expect(res.statusCode).toBe(200);
    const { tasks } = res.json() as PortalProjectDetailResponse;
    expect(tasks).toHaveLength(1);
    expect(Object.keys(tasks[0] ?? {}).sort()).toEqual(['dueDate', 'id', 'status', 'title']);
    expect(tasks[0]).toMatchObject({ title: 'Diseño aprobado', dueDate: '2026-12-20' });
    expect(res.body).not.toContain('interno');
    expect(res.body).not.toContain('Consultar pago');
    expect(res.body).not.toContain('Brenda');
  });

  it('el responsable externo no puede cambiar la visibilidad: 403', async () => {
    const s = await withClient();
    // Aure no es miembro de "Mío", pero tiene una tarea asignada ahí.
    const task = await insertTask(db(), {
      projectId: s.myProject.id,
      createdBy: s.users.brenda.id,
      assigneeId: s.users.aure.id,
    });
    const res = await s.aure.patch(`/tasks/${task.id}`, { visibleToClient: true });
    expect(res.statusCode).toBe(403);
    expect((await s.aure.patch(`/tasks/${task.id}`, { title: 'Sigue editable' })).statusCode).toBe(
      200,
    );
    const own = await s.brenda.patch(`/tasks/${task.id}`, { visibleToClient: true });
    expect(own.statusCode).toBe(200);
  });

  it('al desmarcar una tarea, desaparece del avance', async () => {
    const s = await withClient();
    const created = await s.admin.post(`/projects/${s.myProject.id}/tasks`, {
      title: 'Hito',
      visibleToClient: true,
    });
    await s.brenda.patch(`/tasks/${created.json().task.id}`, { visibleToClient: false });
    const res = (await s.asCarla.get(`/portal/projects/${s.myProject.id}`)).json();
    expect((res as PortalProjectDetailResponse).tasks).toEqual([]);
  });

  it('progreso y próxima fecha solo sobre las tareas visibles', async () => {
    const s = await withClient();
    const project = await insertProject(db(), { name: 'Web', members: [] });
    await s.admin.put(`/projects/${project.id}/viewers`, { userIds: [s.carla.id] });
    const post = (body: object) =>
      s.admin.post(`/projects/${project.id}/tasks`, { title: 'T', ...body });

    let [summary] = (await portalList(s.asCarla)).filter((p) => p.id === project.id);
    expect(summary?.progress).toEqual({ completed: 0, total: 0, percent: 0 });

    await post({ visibleToClient: true, status: 'completada', dueDate: '2026-12-01' });
    await post({ visibleToClient: true, dueDate: '2026-12-15' });
    await post({ visibleToClient: true, dueDate: '2026-12-10' });
    await post({ visibleToClient: false, dueDate: '2026-12-02' }); // interna: no cuenta
    [summary] = (await portalList(s.asCarla)).filter((p) => p.id === project.id);
    expect(summary?.progress).toEqual({ completed: 1, total: 3, percent: 33 });
    expect(summary?.nextDueDate).toBe('2026-12-10');

    const detail = (
      await s.asCarla.get(`/portal/projects/${project.id}`)
    ).json() as PortalProjectDetailResponse;
    expect(detail.tasks.map((t) => [t.status, t.dueDate])).toEqual([
      ['en_progreso', '2026-12-10'],
      ['en_progreso', '2026-12-15'],
      ['completada', '2026-12-01'],
    ]);
  });
});

describe('rol client: usuarios y proyectos', () => {
  it('se invita con el email de avance y, al aceptar, entra por el login', async () => {
    const s = await scenario(db());
    const res = await s.admin.post('/users', {
      email: 'dueno@cliente.test',
      name: 'Dueño',
      role: 'client',
    });
    await s.app.background.idle();
    expect((res.json() as UserResponse).user.role).toBe('client');
    const mail = s.mail.sent.at(-1);
    expect(mail?.subject).toContain('avance de tu proyecto');
    const token = /\/invitacion\/(\S+)/.exec(mail?.text ?? '')?.[1] ?? '';
    const accepted = await s.app.inject({
      method: 'POST',
      url: '/auth/accept-invitation',
      headers: ORIGIN,
      payload: { token, password: OTHER_STRONG_PASSWORD },
    });
    expect(accepted.statusCode).toBe(204);
    expect((await login(s.app, 'dueno@cliente.test', OTHER_STRONG_PASSWORD)).statusCode).toBe(200);
  });

  it('PUT /users/:id/projects de un client lo invita al avance, no lo hace miembro', async () => {
    const s = await withClient();
    const res = await s.admin.put(`/users/${s.carla.id}/projects`, {
      projectIds: [s.otherProject.id],
    });
    expect((res.json() as UserResponse).user.projects.map((p) => p.name)).toEqual(['Ajeno']);
    const memberships = await db()
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.userId, s.carla.id));
    expect(memberships).toEqual([]);
    expect((await portalList(s.asCarla)).map((p) => p.name)).toEqual(['Ajeno']);
    const create = await s.asCarla.post(`/projects/${s.otherProject.id}/tasks`, { title: 'X' });
    expect(create.statusCode).toBe(403);
  });

  it('el detalle del proyecto muestra los clientes que siguen el avance', async () => {
    const s = await withClient();
    const res = await s.admin.get(`/projects/${s.myProject.id}`);
    const { project } = res.json() as ProjectResponse;
    expect(project.viewers).toEqual([{ id: s.carla.id, name: 'Carla' }]);
    expect(project.members.map((m) => m.name)).toEqual(['Brenda']);
  });

  it('members y viewers no se mezclan: 400', async () => {
    const s = await withClient();
    const asMember = await s.admin.put(`/projects/${s.myProject.id}/members`, {
      userIds: [s.carla.id],
    });
    expect(asMember.statusCode).toBe(400);
    const asViewer = await s.admin.put(`/projects/${s.myProject.id}/viewers`, {
      userIds: [s.users.brenda.id],
    });
    expect(asViewer.statusCode).toBe(400);
  });

  it('el rol no cambia entre client y el equipo, en ningún sentido', async () => {
    const s = await withClient();
    for (const [id, role] of [
      [s.carla.id, 'member'],
      [s.carla.id, 'admin'],
      [s.users.brenda.id, 'client'],
      [s.users.ema.id, 'client'],
    ] as const) {
      const res = await s.admin.patch(`/users/${id}`, { role });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('ROLE_CHANGE_NOT_ALLOWED');
    }
    // Un admin tampoco puede pasarse a client a sí mismo.
    const self = await s.admin.patch(`/users/${s.users.martin.id}`, { role: 'client' });
    expect(self.statusCode).toBe(409);
  });

  it('un client no aparece en /team ni se le asignan tareas', async () => {
    const s = await withClient();
    const team = (await s.brenda.get('/team')).json() as TeamResponse;
    expect(team.team.map((u) => u.name)).not.toContain('Carla');
    const res = await s.brenda.post(`/projects/${s.myProject.id}/tasks`, {
      title: 'X',
      assigneeId: s.carla.id,
    });
    expect(res.statusCode).toBe(400);
  });
});
