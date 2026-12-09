import {
  RESOURCE_ERRORS,
  TIME_REPORT_PAGE_SIZE,
  createTimeEntryRequestSchema,
  timeReportQuerySchema,
  updateTimeEntryRequestSchema,
  type TaskTimeResponse,
  type TimeEntryResponse,
  type TimeReportResponse,
  type TimerResponse,
  type UserSeconds,
} from '@duwoh/shared';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  forbidden,
  isAdmin,
  notFound,
  parseId,
  requireAdmin,
  requireStaff,
} from '../auth/permissions.js';
import { requireAuth, type AuthContext } from '../auth/plugin.js';
import { projects, tasks, timeEntries } from '../db/schema/index.js';
import { isUniqueViolation } from '../lib/db-errors.js';
import { AppError } from '../lib/errors.js';
import { parseBody } from '../lib/validation.js';
import { findTask } from '../resources/tasks.js';
import {
  assertValidRange,
  clippedSeconds,
  closeRunning,
  endOrNow,
  groupEntries,
  loadEntries,
  reportRange,
  runningOf,
  tsParam,
} from '../resources/time.js';
import type { RouteDeps } from './deps.js';

export function timeRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate, clock } = deps;
  const withSession = { preHandler: [authenticate, requireStaff] };
  const adminOnly = { preHandler: [authenticate, requireStaff, requireAdmin] };

  async function getEntry(id: string): Promise<TimeEntryResponse> {
    const [entry] = await loadEntries(db, eq(timeEntries.id, id), clock());
    if (!entry) throw notFound('El registro');
    return { entry };
  }

  /**
   * Registro que el usuario puede tocar: el suyo, o cualquiera si es admin, de una tarea a su
   * alcance. Si no, 404: un member no sabe qué registros tienen los demás.
   */
  async function findEntry(auth: AuthContext, id: string) {
    const [row] = await db
      .select({
        userId: timeEntries.userId,
        taskId: timeEntries.taskId,
        startedAt: timeEntries.startedAt,
        endedAt: timeEntries.endedAt,
      })
      .from(timeEntries)
      .where(eq(timeEntries.id, id));
    if (!row || (row.userId !== auth.user.id && !isAdmin(auth))) throw notFound('El registro');
    try {
      await findTask(db, auth, row.taskId, 'view');
    } catch {
      throw notFound('El registro');
    }
    return row;
  }

  /* ── Cronómetro ──────────────────────────────────────────────────────── */

  app.get('/timer', withSession, async (request): Promise<TimerResponse> => {
    const auth = requireAuth(request);
    const now = clock();
    const [entry] = await loadEntries(db, runningOf(auth.user.id), now);
    if (!entry) return { entry: null };
    try {
      await findTask(db, auth, entry.task.id, 'view', { writable: true });
    } catch {
      // Perdió acceso a la tarea (o se archivó el proyecto): se cierra y se conserva lo registrado.
      await closeRunning(db, eq(timeEntries.id, entry.id), now);
      return { entry: null };
    }
    return { entry };
  });

  /** Play: cierra el que corría en otra tarea y abre uno nuevo. En la misma tarea, no cambia nada. */
  async function startTimer(userId: string, taskId: string): Promise<string> {
    return db.transaction(async (tx) => {
      const now = clock();
      const [running] = await tx
        .select({ id: timeEntries.id, taskId: timeEntries.taskId })
        .from(timeEntries)
        .where(runningOf(userId));
      if (running?.taskId === taskId) return running.id;
      if (running) await closeRunning(tx, eq(timeEntries.id, running.id), now);
      const [created] = await tx
        .insert(timeEntries)
        .values({ taskId, userId, startedAt: now, source: 'timer' })
        .returning({ id: timeEntries.id });
      if (!created) throw new Error('no se pudo iniciar el cronómetro');
      return created.id;
    });
  }

  app.post('/tasks/:id/timer/start', withSession, async (request): Promise<TimeEntryResponse> => {
    const auth = requireAuth(request);
    const taskId = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, taskId, 'view', { writable: true });
    let id: string;
    try {
      id = await startTimer(auth.user.id, taskId);
    } catch (error) {
      // Dos plays a la vez (otra pestaña u otro dispositivo): el índice único frenó al segundo.
      if (!isUniqueViolation(error, 'time_entries_one_running_key')) throw error;
      id = await startTimer(auth.user.id, taskId);
    }
    return getEntry(id);
  });

  /** Pausa y stop: los dos cortan el tramo. "¿Completar la tarea?" lo pregunta el front. */
  app.post('/timer/pause', withSession, async (request): Promise<TimeEntryResponse> => {
    const auth = requireAuth(request);
    const [closed] = await closeRunning(db, runningOf(auth.user.id), clock());
    if (!closed) {
      throw new AppError(
        409,
        RESOURCE_ERRORS.NO_RUNNING_TIMER,
        'No tenés un cronómetro corriendo.',
      );
    }
    return getEntry(closed.id);
  });

  /* ── Registros de una tarea ──────────────────────────────────────────── */

  app.get('/tasks/:id/time-entries', withSession, async (request): Promise<TaskTimeResponse> => {
    const auth = requireAuth(request);
    const taskId = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, taskId, 'view');
    const all = await loadEntries(db, eq(timeEntries.taskId, taskId), clock());
    const visible = isAdmin(auth) ? all : all.filter((entry) => entry.user.id === auth.user.id);

    const byUser = new Map<string, UserSeconds>();
    for (const entry of visible) {
      const line = byUser.get(entry.user.id) ?? { user: entry.user, seconds: 0 };
      line.seconds += entry.seconds;
      byUser.set(entry.user.id, line);
    }
    return {
      totalSeconds: all.reduce((sum, entry) => sum + entry.seconds, 0),
      byUser: [...byUser.values()].sort((a, b) => b.seconds - a.seconds),
      entries: visible,
    };
  });

  app.post('/tasks/:id/time-entries', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const taskId = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, taskId, 'view', { writable: true });
    const body = parseBody(createTimeEntryRequestSchema, request.body);
    const range = { startedAt: new Date(body.startedAt), endedAt: new Date(body.endedAt) };
    await assertValidRange(db, { userId: auth.user.id, ...range }, clock());
    const [created] = await db
      .insert(timeEntries)
      .values({ taskId, userId: auth.user.id, ...range, source: 'manual', note: body.note ?? null })
      .returning({ id: timeEntries.id });
    if (!created) throw new Error('no se pudo crear el registro');
    return reply.code(201).send(await getEntry(created.id));
  });

  app.patch('/time-entries/:id', withSession, async (request): Promise<TimeEntryResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El registro');
    const current = await findEntry(auth, id);
    await findTask(db, auth, current.taskId, 'view', { writable: true });
    if (!current.endedAt) {
      throw new AppError(
        409,
        RESOURCE_ERRORS.TIMER_RUNNING,
        'El cronómetro está corriendo: pausalo antes de corregirlo.',
      );
    }
    const body = parseBody(updateTimeEntryRequestSchema, request.body);
    const range = {
      startedAt: body.startedAt ? new Date(body.startedAt) : current.startedAt,
      endedAt: body.endedAt ? new Date(body.endedAt) : current.endedAt,
    };
    await assertValidRange(db, { userId: current.userId, exceptId: id, ...range }, clock());
    await db
      .update(timeEntries)
      .set({ ...range, ...(body.note !== undefined && { note: body.note }) })
      .where(eq(timeEntries.id, id));
    return getEntry(id);
  });

  app.delete('/time-entries/:id', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El registro');
    const current = await findEntry(auth, id);
    if (current.userId !== auth.user.id && !isAdmin(auth)) throw forbidden();
    await db.delete(timeEntries).where(eq(timeEntries.id, id));
    return reply.code(204).send();
  });

  /* ── Reporte (solo admin) ────────────────────────────────────────────── */

  app.get('/time-report', adminOnly, async (request): Promise<TimeReportResponse> => {
    const query = parseBody(timeReportQuerySchema, request.query);
    const now = clock();
    const { from, to, fromTs, toTs } = reportRange(now, query.from, query.to);
    const entries = await loadEntries(
      db,
      and(
        lt(timeEntries.startedAt, toTs),
        gt(endOrNow(now), tsParam(fromTs)),
        query.projectId ? eq(tasks.projectId, query.projectId) : undefined,
        query.userId ? eq(timeEntries.userId, query.userId) : undefined,
        query.clientId ? eq(projects.clientId, query.clientId) : undefined,
      ),
      now,
    );
    const secondsOf = (entry: (typeof entries)[number]) => clippedSeconds(entry, fromTs, toTs, now);
    const start = (query.page - 1) * TIME_REPORT_PAGE_SIZE;
    return {
      from,
      to,
      totalSeconds: entries.reduce((sum, entry) => sum + secondsOf(entry), 0),
      groups: groupEntries(entries, query.groupBy, secondsOf, fromTs),
      entries: entries.slice(start, start + TIME_REPORT_PAGE_SIZE),
      entryCount: entries.length,
      page: query.page,
    };
  });
}
