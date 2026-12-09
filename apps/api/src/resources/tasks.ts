import { RESOURCE_ERRORS, type Task, type TaskStatus } from '@duwoh/shared';
import { and, eq, min, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../db/client.js';
import { projects, tasks, users } from '../db/schema/index.js';
import { forbidden, notFound, visibleTasks } from '../auth/permissions.js';
import type { AuthContext } from '../auth/plugin.js';
import { AppError } from '../lib/errors.js';
import { isAssignableUser } from './users.js';

const assignee = alias(users, 'assignee');
const creator = alias(users, 'creator');

/** Segundos registrados en la tarea; el cronómetro que corre cuenta hasta `now`. */
export const trackedSecondsSql = (now: Date) =>
  sql<number>`(select coalesce(sum(extract(epoch from (coalesce(te.ended_at, ${now.toISOString()}::timestamptz) - te.started_at))), 0) from time_entries te where te.task_id = ${tasks.id})`.mapWith(
    (value) => Math.max(0, Math.round(Number(value))),
  );

/** Tareas con su proyecto, responsable, creador, tiempo y cantidad de comentarios e imágenes. */
export async function loadTasks(
  db: Database,
  where: SQL | undefined,
  orderBy: SQL[],
  now: Date = new Date(),
): Promise<Task[]> {
  const rows = await db
    .select({
      task: tasks,
      trackedSeconds: trackedSecondsSql(now),
      commentCount: sql<number>`(select count(*)::int from task_comments c where c.task_id = ${tasks.id})`,
      attachmentCount: sql<number>`(select count(*)::int from task_attachments a where a.task_id = ${tasks.id})`,
      project: { id: projects.id, name: projects.name, color: projects.color },
      assigneeName: assignee.name,
      creatorName: creator.name,
    })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .leftJoin(assignee, eq(assignee.id, tasks.assigneeId))
    .innerJoin(creator, eq(creator.id, tasks.createdBy))
    .where(where)
    .orderBy(...orderBy);

  return rows.map((row) => {
    const { task, project, assigneeName, creatorName } = row;
    return {
      id: task.id,
      project,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      position: task.position,
      checklist: task.checklist,
      visibleToClient: task.visibleToClient,
      assignee:
        task.assigneeId && assigneeName !== null
          ? { id: task.assigneeId, name: assigneeName }
          : null,
      createdBy: { id: task.createdBy, name: creatorName },
      trackedSeconds: row.trackedSeconds,
      commentCount: row.commentCount,
      attachmentCount: row.attachmentCount,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  });
}

export interface FoundTask {
  id: string;
  projectId: string;
  status: TaskStatus;
  title: string;
  assigneeId: string | null;
  archived: boolean;
}

/**
 * Tarea puntual a su alcance; si no, 404. Admin: también de proyectos archivados.
 * Con `writable`, un proyecto archivado da 403 (no se comenta, sube ni registra tiempo en él).
 */
export async function findTask(
  db: Database,
  auth: AuthContext,
  id: string,
  action: 'view' | 'edit' | 'delete',
  { writable = false } = {},
): Promise<FoundTask> {
  const [row] = await db
    .select({
      id: tasks.id,
      projectId: tasks.projectId,
      status: tasks.status,
      title: tasks.title,
      assigneeId: tasks.assigneeId,
      archivedAt: projects.archivedAt,
    })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .where(and(eq(tasks.id, id), visibleTasks(db, auth, action, true)));
  if (!row) throw notFound('La tarea');
  const { archivedAt, ...rest } = row;
  if (writable && archivedAt) throw forbidden('El proyecto está archivado.');
  return { ...rest, archived: archivedAt !== null };
}

/** Posición para quedar arriba de la columna (`status`) del proyecto. */
export async function topPosition(
  db: Database,
  projectId: string,
  status: TaskStatus,
): Promise<number> {
  const [row] = await db
    .select({ top: min(tasks.position) })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), eq(tasks.status, status)));
  return row?.top === null || row?.top === undefined ? 0 : row.top - 1;
}

/** El responsable tiene que ser un usuario activo con la invitación aceptada (sea o no miembro). */
export async function assertAssignable(db: Database, userId: string): Promise<void> {
  if (!(await isAssignableUser(db, userId))) {
    throw new AppError(
      400,
      RESOURCE_ERRORS.VALIDATION_ERROR,
      'assigneeId: el responsable tiene que ser un usuario activo del equipo.',
    );
  }
}
