import {
  MAX_TIME_ENTRY_SECONDS,
  RESOURCE_ERRORS,
  type TimeEntry,
  type TimeReportGroup,
} from '@duwoh/shared';
import { and, desc, eq, gt, isNull, lt, ne, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { projects, tasks, timeEntries, users } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Executor = Database | Tx;

const toSeconds = (ms: number) => Math.max(0, Math.round(ms / 1000));

/** Registros con su tarea, proyecto y persona. El `where` puede usar `tasks` y `projects`. */
export async function loadEntries(
  db: Executor,
  where: SQL | undefined,
  now: Date,
  orderBy: SQL[] = [desc(timeEntries.startedAt)],
): Promise<TimeEntry[]> {
  const rows = await db
    .select({
      entry: timeEntries,
      task: { id: tasks.id, title: tasks.title },
      project: { id: projects.id, name: projects.name, color: projects.color },
      userName: users.name,
    })
    .from(timeEntries)
    .innerJoin(tasks, eq(tasks.id, timeEntries.taskId))
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .innerJoin(users, eq(users.id, timeEntries.userId))
    .where(where)
    .orderBy(...orderBy);
  return rows.map(({ entry: e, task, project, userName }) => ({
    id: e.id,
    task,
    project,
    user: { id: e.userId, name: userName },
    startedAt: e.startedAt.toISOString(),
    endedAt: e.endedAt?.toISOString() ?? null,
    source: e.source,
    note: e.note,
    seconds: toSeconds((e.endedAt ?? now).getTime() - e.startedAt.getTime()),
  }));
}

/** Instante como parámetro SQL (comparado contra una expresión, Drizzle no sabe convertir el Date). */
export const tsParam = (date: Date) => sql`${date.toISOString()}::timestamptz`;

/** Fin del registro; si el cronómetro corre, `now`. */
export const endOrNow = (now: Date) => sql`coalesce(${timeEntries.endedAt}, ${tsParam(now)})`;

export const runningOf = (userId: string) =>
  and(eq(timeEntries.userId, userId), isNull(timeEntries.endedAt));

/** Cierra en `now` los cronómetros que cumplan `where` (sobre `time_entries`). */
export async function closeRunning(db: Executor, where: SQL | undefined, now: Date) {
  return db
    .update(timeEntries)
    .set({ endedAt: now })
    .where(and(isNull(timeEntries.endedAt), where))
    .returning({ id: timeEntries.id });
}

/** Cronómetros de las tareas de un proyecto (al archivarlo). */
export const inProject = (projectId: string) =>
  sql`${timeEntries.taskId} in (select id from tasks where project_id = ${projectId})`;

const invalid = (message: string) => new AppError(400, RESOURCE_ERRORS.VALIDATION_ERROR, message);

/**
 * Reglas de un registro cerrado: el final después del inicio, nada en el futuro, como máximo
 * 16 h y sin pisar otro registro de la misma persona (`exceptId`: el que se está editando).
 */
export async function assertValidRange(
  db: Database,
  range: { userId: string; startedAt: Date; endedAt: Date; exceptId?: string },
  now: Date,
): Promise<void> {
  const { userId, startedAt, endedAt, exceptId } = range;
  if (endedAt <= startedAt) throw invalid('endedAt: el final tiene que ser posterior al inicio.');
  if (endedAt > now) throw invalid('endedAt: no puede estar en el futuro.');
  if (endedAt.getTime() - startedAt.getTime() > MAX_TIME_ENTRY_SECONDS * 1000) {
    throw invalid('endedAt: un registro dura como máximo 16 h.');
  }
  const [overlap] = await db
    .select({ id: timeEntries.id })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, userId),
        exceptId ? ne(timeEntries.id, exceptId) : undefined,
        lt(timeEntries.startedAt, endedAt),
        gt(endOrNow(now), tsParam(startedAt)),
      ),
    )
    .limit(1);
  if (overlap) {
    throw new AppError(
      409,
      RESOURCE_ERRORS.TIME_ENTRY_OVERLAP,
      'Ese horario se pisa con otro registro tuyo.',
    );
  }
}

/* ── Reporte ─────────────────────────────────────────────────────────────── */

/** Argentina es UTC−3 todo el año (sin horario de verano desde 2009). */
const AR_OFFSET = '-03:00';
const AR_OFFSET_MS = 3 * 60 * 60 * 1000;

export const startOfArDay = (day: string) => new Date(`${day}T00:00:00${AR_OFFSET}`);
export const arDay = (instant: Date) =>
  new Date(instant.getTime() - AR_OFFSET_MS).toISOString().slice(0, 10);
export const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Rango del reporte: por defecto, los últimos 30 días (hoy incluido). */
export function reportRange(now: Date, from?: string, to?: string) {
  const end = to ?? arDay(now);
  const start = from ?? addDays(end, -29);
  return { from: start, to: end, fromTs: startOfArDay(start), toTs: startOfArDay(addDays(end, 1)) };
}

/** Segundos del registro que caen dentro del rango. */
export function clippedSeconds(entry: TimeEntry, fromTs: Date, toTs: Date, now: Date): number {
  const start = Math.max(Date.parse(entry.startedAt), fromTs.getTime());
  const end = Math.min(entry.endedAt ? Date.parse(entry.endedAt) : now.getTime(), toTs.getTime());
  return toSeconds(end - start);
}

export function groupEntries(
  entries: TimeEntry[],
  groupBy: TimeReportGroup,
  secondsOf: (entry: TimeEntry) => number,
  fromTs: Date,
) {
  const groups = new Map<string, { key: string; label: string; seconds: number }>();
  for (const entry of entries) {
    const [key, label] =
      groupBy === 'project'
        ? [entry.project.id, entry.project.name]
        : groupBy === 'user'
          ? [entry.user.id, entry.user.name]
          : groupBy === 'task'
            ? [entry.task.id, `${entry.task.title} · ${entry.project.name}`]
            : // Por día: el día en que arrancó (o el inicio del rango, si arrancó antes).
              ((day) => [day, day])(
                arDay(new Date(Math.max(Date.parse(entry.startedAt), fromTs.getTime()))),
              );
    const group = groups.get(key) ?? { key, label, seconds: 0 };
    group.seconds += secondsOf(entry);
    groups.set(key, group);
  }
  const list = [...groups.values()];
  return groupBy === 'day'
    ? list.sort((a, b) => a.key.localeCompare(b.key))
    : list.sort((a, b) => b.seconds - a.seconds || a.label.localeCompare(b.label));
}
