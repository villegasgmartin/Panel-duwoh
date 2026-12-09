import {
  createTaskRequestSchema,
  listTasksQuerySchema,
  reorderTasksRequestSchema,
  updateTaskRequestSchema,
  type TaskListResponse,
  type TaskResponse,
} from '@duwoh/shared';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  accessibleProject,
  forbidden,
  isAdmin,
  notFound,
  parseId,
  requireStaff,
  visibleTasks,
} from '../auth/permissions.js';
import { requireAuth, type AuthContext } from '../auth/plugin.js';
import { projects, taskAttachments, tasks } from '../db/schema/index.js';
import { containsPattern } from '../lib/db-errors.js';
import { parseBody } from '../lib/validation.js';
import {
  assertAssignable,
  findTask as findTaskIn,
  loadTasks,
  topPosition,
} from '../resources/tasks.js';
import { recordTaskEvents, userName, type NewTaskEvent } from '../resources/activity.js';
import { scheduleImageCleanup } from './attachments.js';
import type { RouteDeps } from './deps.js';

/** Tablero global: agrupadas por proyecto y, dentro de cada uno, por columna y posición. */
const boardOrder = [
  asc(projects.name),
  asc(projects.id),
  asc(tasks.status),
  asc(tasks.position),
  desc(tasks.createdAt),
];

export function taskRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate, clock } = deps;
  const withSession = { preHandler: [authenticate, requireStaff] };

  const findTask = (auth: AuthContext, id: string, action: 'view' | 'edit' | 'delete') =>
    findTaskIn(db, auth, id, action);

  async function getTask(id: string): Promise<TaskResponse> {
    const [task] = await loadTasks(db, eq(tasks.id, id), [], clock());
    if (!task) throw notFound('La tarea');
    return { task };
  }

  /** El usuario tiene que ser admin o miembro del proyecto (no alcanza con ser responsable de una tarea). */
  async function assertProjectAccess(auth: AuthContext, projectId: string): Promise<void> {
    if (!(await isProjectMember(auth, projectId))) throw notFound('El proyecto');
  }

  /** Admin, o miembro del proyecto (no alcanza con ser responsable de una tarea). */
  async function isProjectMember(auth: AuthContext, projectId: string): Promise<boolean> {
    const [row] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), accessibleProject(db, auth)));
    return row !== undefined;
  }

  app.get('/tasks', withSession, async (request): Promise<TaskListResponse> => {
    const auth = requireAuth(request);
    const query = parseBody(listTasksQuerySchema, request.query);
    const pattern = query.q ? containsPattern(query.q) : undefined;
    const where = and(
      visibleTasks(db, auth, 'view'),
      query.projectId ? eq(tasks.projectId, query.projectId) : undefined,
      query.status ? eq(tasks.status, query.status) : undefined,
      query.assigneeId ? eq(tasks.assigneeId, query.assigneeId) : undefined,
      query.mine ? eq(tasks.assigneeId, auth.user.id) : undefined,
      pattern
        ? or(
            ilike(tasks.title, pattern),
            ilike(tasks.description, pattern),
            sql`exists (select 1 from jsonb_array_elements(${tasks.checklist}) as item where item->>'text' ilike ${pattern})`,
          )
        : undefined,
    );
    return { tasks: await loadTasks(db, where, boardOrder, clock()) };
  });

  app.get('/projects/:id/tasks', withSession, async (request): Promise<TaskListResponse> => {
    const auth = requireAuth(request);
    const projectId = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    await assertProjectAccess(auth, projectId);
    const list = await loadTasks(
      db,
      eq(tasks.projectId, projectId),
      [asc(tasks.status), asc(tasks.position), desc(tasks.createdAt)],
      clock(),
    );
    return { tasks: list };
  });

  app.post('/projects/:id/tasks', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const projectId = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    await assertProjectAccess(auth, projectId);
    const body = parseBody(createTaskRequestSchema, request.body);
    if (body.assigneeId) await assertAssignable(db, body.assigneeId);

    const status = body.status ?? 'en_progreso';
    const [created] = await db
      .insert(tasks)
      .values({
        ...body,
        status,
        projectId,
        position: await topPosition(db, projectId, status),
        // Lo pone la API, nunca el body.
        createdBy: auth.user.id,
      })
      .returning({ id: tasks.id });
    if (!created) throw new Error('no se pudo crear la tarea');
    await recordTaskEvents(db, [
      { taskId: created.id, actorId: auth.user.id, type: 'created', to: status },
    ]);
    return reply.code(201).send(await getTask(created.id));
  });

  app.patch('/tasks/order', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const { items } = parseBody(reorderTasksRequestSchema, request.body);
    const ids = items.map((item) => item.id);

    await db.transaction(async (tx) => {
      const editable = await tx
        .select({ id: tasks.id, status: tasks.status })
        .from(tasks)
        .innerJoin(projects, eq(projects.id, tasks.projectId))
        .where(and(inArray(tasks.id, ids), visibleTasks(db, auth, 'edit', isAdmin(auth))));
      // Si alguna no está a su alcance, falla todo el lote.
      if (editable.length !== ids.length) throw notFound('Alguna tarea');
      const before = new Map(editable.map((row) => [row.id, row.status]));
      await recordTaskEvents(
        tx,
        items
          .filter((item) => before.get(item.id) !== item.status)
          .map((item) => ({
            taskId: item.id,
            actorId: auth.user.id,
            type: 'status' as const,
            from: before.get(item.id) ?? null,
            to: item.status,
          })),
      );
      for (const item of items) {
        await tx
          .update(tasks)
          .set({ status: item.status, position: item.position })
          .where(eq(tasks.id, item.id));
      }
    });
    return reply.code(204).send();
  });

  app.patch('/tasks/:id', withSession, async (request): Promise<TaskResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
    const current = await findTask(auth, id, 'edit');
    const body = parseBody(updateTaskRequestSchema, request.body);
    if (body.assigneeId) await assertAssignable(db, body.assigneeId);
    // Mostrarle una tarea al cliente es decisión de quien está en el proyecto: el responsable
    // externo (no miembro) edita la tarea, pero no su visibilidad.
    if (body.visibleToClient !== undefined && !(await isProjectMember(auth, current.projectId))) {
      throw forbidden();
    }

    // Si cambia de columna, va arriba de la nueva (como en CodeDesk).
    const moved = body.status !== undefined && body.status !== current.status;
    const changes = {
      ...body,
      ...(moved &&
        body.status && { position: await topPosition(db, current.projectId, body.status) }),
    };
    const events: NewTaskEvent[] = [];
    if (moved) {
      events.push({
        taskId: id,
        actorId: auth.user.id,
        type: 'status',
        from: current.status,
        to: body.status ?? null,
      });
    }
    if (body.assigneeId !== undefined && body.assigneeId !== current.assigneeId) {
      events.push({
        taskId: id,
        actorId: auth.user.id,
        type: 'assignee',
        from: await userName(db, current.assigneeId),
        to: await userName(db, body.assigneeId),
      });
    }
    if (Object.values(changes).some((value) => value !== undefined)) {
      await db.transaction(async (tx) => {
        await tx.update(tasks).set(changes).where(eq(tasks.id, id));
        await recordTaskEvents(tx, events);
      });
    }
    return getTask(id);
  });

  app.delete('/tasks/:id', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(auth, id, 'delete');
    const images = await db
      .select({ publicId: taskAttachments.publicId })
      .from(taskAttachments)
      .where(eq(taskAttachments.taskId, id));
    // Comentarios, eventos, imágenes y registros de tiempo se borran con la tarea (cascade).
    await db.delete(tasks).where(eq(tasks.id, id));
    scheduleImageCleanup(
      app,
      deps,
      images.map((image) => image.publicId),
    );
    return reply.code(204).send();
  });
}
