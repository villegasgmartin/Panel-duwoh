import { RESOURCE_ERRORS, type Task, type TaskStatus } from '@duwoh/shared';
import { and, eq, min, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../db/client.js';
import { projects, tasks, users } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { isAssignableUser } from './users.js';

const assignee = alias(users, 'assignee');
const creator = alias(users, 'creator');

/** Tareas con su proyecto, responsable y creador. El `where` puede usar `projects`. */
export async function loadTasks(
  db: Database,
  where: SQL | undefined,
  orderBy: SQL[],
): Promise<Task[]> {
  const rows = await db
    .select({
      task: tasks,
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

  return rows.map(({ task, project, assigneeName, creatorName }) => ({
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
      task.assigneeId && assigneeName !== null ? { id: task.assigneeId, name: assigneeName } : null,
    createdBy: { id: task.createdBy, name: creatorName },
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  }));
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
