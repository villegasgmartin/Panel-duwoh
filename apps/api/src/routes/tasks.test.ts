import type { TaskListResponse, TaskResponse } from '@duwoh/shared';
import { describe, expect, it } from 'vitest';
import { createUser } from '../../test/auth-helpers.js';
import { useTestDb } from '../../test/helpers.js';
import { insertProject, insertTask, setupTeam } from '../../test/resource-helpers.js';

const database = useTestDb();
const db = () => database.db;

const task = (res: { json: () => unknown }) => (res.json() as TaskResponse).task;
const titles = (res: { json: () => unknown }) =>
  (res.json() as TaskListResponse).tasks.map((t) => t.title);

/** Brenda es miembro del proyecto "SEO"; Aure no. */
async function scenario() {
  const team = await setupTeam(db());
  const project = await insertProject(db(), { name: 'SEO', members: [team.users.brenda.id] });
  return { ...team, project };
}

describe('tareas', () => {
  it('se crean con los valores por defecto, arriba de su columna', async () => {
    const s = await scenario();
    const first = await s.brenda.post(`/projects/${s.project.id}/tasks`, { title: 'Primera' });
    expect(first.statusCode).toBe(201);
    expect(task(first)).toMatchObject({
      status: 'en_progreso',
      priority: null,
      dueDate: null,
      checklist: [],
      assignee: null,
      createdBy: { id: s.users.brenda.id, name: 'Brenda' },
      project: { id: s.project.id, name: 'SEO' },
    });
    await s.brenda.post(`/projects/${s.project.id}/tasks`, { title: 'Segunda' });
    expect(titles(await s.brenda.get(`/projects/${s.project.id}/tasks`))).toEqual([
      'Segunda',
      'Primera',
    ]);
  });

  it('created_by lo pone la API aunque el body traiga otro', async () => {
    const s = await scenario();
    const res = await s.brenda.post(`/projects/${s.project.id}/tasks`, {
      title: 'X',
      createdBy: s.users.martin.id,
    });
    expect(task(res).createdBy.id).toBe(s.users.brenda.id);
  });

  it('edita estado, prioridad, fecha límite y checklist; al cambiar de columna va arriba', async () => {
    const s = await scenario();
    const base = { projectId: s.project.id, createdBy: s.users.martin.id };
    await insertTask(db(), { ...base, title: 'Ya pendiente', status: 'pendiente', position: 5 });
    const mine = await insertTask(db(), { ...base, title: 'Mía' });
    const res = await s.brenda.patch(`/tasks/${mine.id}`, {
      status: 'pendiente',
      priority: 'alta',
      dueDate: '2026-12-31',
      checklist: [
        { id: 'a', text: 'Keywords', done: true },
        { id: 'b', text: 'Ficha de Google', done: false },
      ],
    });
    expect(res.statusCode).toBe(200);
    expect(task(res)).toMatchObject({
      status: 'pendiente',
      priority: 'alta',
      dueDate: '2026-12-31',
    });
    expect(task(res).checklist).toHaveLength(2);
    expect(task(res).position).toBeLessThan(5);

    const bad = await s.brenda.patch(`/tasks/${mine.id}`, {
      checklist: [
        { id: 'a', text: 'Uno', done: false },
        { id: 'a', text: 'Dos', done: false },
      ],
    });
    expect(bad.statusCode).toBe(400);
  });

  it('reordena en lote y mueve entre columnas', async () => {
    const s = await scenario();
    const base = { projectId: s.project.id, createdBy: s.users.martin.id };
    const a = await insertTask(db(), { ...base, title: 'A', position: 1 });
    const b = await insertTask(db(), { ...base, title: 'B', position: 2 });
    const c = await insertTask(db(), { ...base, title: 'C', position: 3 });
    const res = await s.brenda.patch('/tasks/order', {
      items: [
        { id: c.id, status: 'en_progreso', position: 0.5 },
        { id: a.id, status: 'completada', position: 0 },
      ],
    });
    expect(res.statusCode).toBe(204);
    const list = (await s.brenda.get(`/projects/${s.project.id}/tasks`)).json() as TaskListResponse;
    expect(list.tasks.map((t) => [t.title, t.status])).toEqual([
      ['C', 'en_progreso'],
      ['B', 'en_progreso'],
      ['A', 'completada'],
    ]);
    expect(b.position).toBe(2);
  });

  it('la búsqueda encuentra texto del checklist', async () => {
    const s = await scenario();
    await s.brenda.post(`/projects/${s.project.id}/tasks`, {
      title: 'Auditoría',
      checklist: [{ id: '1', text: 'Revisar sitemap', done: false }],
    });
    await s.brenda.post(`/projects/${s.project.id}/tasks`, { title: 'Otra' });
    expect(titles(await s.brenda.get('/tasks?q=SITEMAP'))).toEqual(['Auditoría']);
    // Las claves del JSON no cuentan como texto.
    expect(titles(await s.brenda.get('/tasks?q=done'))).toEqual([]);
  });

  it('/tasks agrupa por proyecto y, dentro, por columna y posición', async () => {
    const s = await scenario();
    const other = await insertProject(db(), { name: 'App', members: [s.users.brenda.id] });
    const by = s.users.martin.id;
    await insertTask(db(), { projectId: s.project.id, createdBy: by, title: 'SEO 2', position: 2 });
    await insertTask(db(), {
      projectId: other.id,
      createdBy: by,
      title: 'App pend',
      status: 'pendiente',
    });
    await insertTask(db(), { projectId: s.project.id, createdBy: by, title: 'SEO 1', position: 1 });
    await insertTask(db(), { projectId: other.id, createdBy: by, title: 'App prog' });
    expect(titles(await s.brenda.get('/tasks'))).toEqual([
      'App prog',
      'App pend',
      'SEO 1',
      'SEO 2',
    ]);
    expect(titles(await s.brenda.get('/tasks?status=pendiente'))).toEqual(['App pend']);
    expect(titles(await s.brenda.get(`/tasks?projectId=${other.id}`))).toEqual([
      'App prog',
      'App pend',
    ]);
  });
});

describe('tareas entre empleados', () => {
  it('un member asigna a un admin y a un member que no está en el proyecto', async () => {
    const s = await scenario();
    const toAdmin = await s.brenda.post(`/projects/${s.project.id}/tasks`, {
      title: 'Revisar entrega',
      assigneeId: s.users.martin.id,
    });
    expect(task(toAdmin).assignee).toEqual({ id: s.users.martin.id, name: 'Martin' });

    const toAure = await s.brenda.post(`/projects/${s.project.id}/tasks`, {
      title: 'Cargar textos',
      assigneeId: s.users.aure.id,
    });
    expect(toAure.statusCode).toBe(201);
    expect(titles(await s.aure.get('/tasks?mine=true'))).toEqual(['Cargar textos']);
  });

  it('el responsable externo ve y edita su tarea, pero no el proyecto ni sus otras tareas', async () => {
    const s = await scenario();
    const by = s.users.brenda.id;
    const shared = await insertTask(db(), {
      projectId: s.project.id,
      createdBy: by,
      title: 'Para Aure',
      assigneeId: s.users.aure.id,
    });
    await insertTask(db(), { projectId: s.project.id, createdBy: by, title: 'Interna' });

    expect(titles(await s.aure.get('/tasks'))).toEqual(['Para Aure']);
    const edit = await s.aure.patch(`/tasks/${shared.id}`, { status: 'completada' });
    expect(edit.statusCode).toBe(200);
    const order = await s.aure.patch('/tasks/order', {
      items: [{ id: shared.id, status: 'pendiente', position: 3 }],
    });
    expect(order.statusCode).toBe(204);

    expect((await s.aure.get(`/projects/${s.project.id}`)).statusCode).toBe(404);
    expect((await s.aure.get(`/projects/${s.project.id}/tasks`)).statusCode).toBe(404);
    expect((await s.aure.post(`/projects/${s.project.id}/tasks`, { title: 'X' })).statusCode).toBe(
      404,
    );
    // Borrar es solo de los miembros del proyecto.
    expect((await s.aure.del(`/tasks/${shared.id}`)).statusCode).toBe(404);
    expect((await s.brenda.del(`/tasks/${shared.id}`)).statusCode).toBe(204);
  });

  it('al reasignarla, el responsable externo anterior deja de verla', async () => {
    const s = await scenario();
    const shared = await insertTask(db(), {
      projectId: s.project.id,
      createdBy: s.users.brenda.id,
      assigneeId: s.users.aure.id,
    });
    // Aure la devuelve a un admin.
    const res = await s.aure.patch(`/tasks/${shared.id}`, { assigneeId: s.users.ema.id });
    expect(task(res).assignee?.name).toBe('Ema');
    expect((await s.aure.get('/tasks')).json()).toEqual({ tasks: [] });
    expect((await s.aure.patch(`/tasks/${shared.id}`, { title: 'X' })).statusCode).toBe(404);
  });

  it('no se asigna a un usuario inactivo ni con la invitación pendiente', async () => {
    const s = await scenario();
    const inactive = await createUser(db(), { email: 'baja@duwoh.test', isActive: false });
    const pending = await createUser(db(), { email: 'pend@duwoh.test', password: null });
    for (const assigneeId of [inactive.id, pending.id, '00000000-0000-4000-8000-000000000000']) {
      const res = await s.brenda.post(`/projects/${s.project.id}/tasks`, {
        title: 'X',
        assigneeId,
      });
      expect(res.statusCode).toBe(400);
    }
  });

  it('si deja de ser miembro, sigue viendo las tareas que tiene asignadas', async () => {
    const s = await scenario();
    await insertTask(db(), {
      projectId: s.project.id,
      createdBy: s.users.martin.id,
      title: 'Suya',
      assigneeId: s.users.brenda.id,
    });
    await insertTask(db(), {
      projectId: s.project.id,
      createdBy: s.users.martin.id,
      title: 'Otra',
    });
    await s.admin.put(`/projects/${s.project.id}/members`, { userIds: [] });
    expect(titles(await s.brenda.get('/tasks'))).toEqual(['Suya']);
  });
});
