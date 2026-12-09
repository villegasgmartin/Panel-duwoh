import type { PortalProject, PortalTask } from '@duwoh/shared';
import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { projects, tasks } from '../db/schema/index.js';

/*
 * Avance para el cliente. Las respuestas se arman desde cero con los campos permitidos: nunca se
 * recorta una tarea completa, así un campo nuevo de `tasks` no se filtra por error.
 */

const onlyVisible = eq(tasks.visibleToClient, true);

/** Proyectos con su progreso, calculado solo sobre las tareas visibles para el cliente. */
export async function loadPortalProjects(
  db: Database,
  where: SQL | undefined,
): Promise<PortalProject[]> {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      type: projects.type,
      status: projects.status,
      color: projects.color,
      logoUrl: projects.logoUrl,
    })
    .from(projects)
    .where(where)
    .orderBy(asc(projects.name));
  if (rows.length === 0) return [];

  const stats = await db
    .select({
      projectId: tasks.projectId,
      total: sql<number>`count(*)::int`,
      completed: sql<number>`(count(*) filter (where ${tasks.status} = 'completada'))::int`,
      nextDueDate: sql<
        string | null
      >`(min(${tasks.dueDate}) filter (where ${tasks.status} <> 'completada'))::text`,
    })
    .from(tasks)
    .where(
      and(
        inArray(
          tasks.projectId,
          rows.map((row) => row.id),
        ),
        onlyVisible,
      ),
    )
    .groupBy(tasks.projectId);
  const statsBy = new Map(stats.map((row) => [row.projectId, row]));

  return rows.map((project) => {
    const stat = statsBy.get(project.id);
    const total = stat?.total ?? 0;
    const completed = stat?.completed ?? 0;
    return {
      ...project,
      progress: {
        completed,
        total,
        percent: total === 0 ? 0 : Math.round((completed / total) * 100),
      },
      nextDueDate: stat?.nextDueDate ?? null,
    };
  });
}

/** Tareas visibles del proyecto: solo título, estado y fecha prevista. */
export function loadPortalTasks(db: Database, projectId: string): Promise<PortalTask[]> {
  return db
    .select({ id: tasks.id, title: tasks.title, status: tasks.status, dueDate: tasks.dueDate })
    .from(tasks)
    .where(and(eq(tasks.projectId, projectId), onlyVisible))
    .orderBy(asc(tasks.status), sql`${tasks.dueDate} asc nulls last`, asc(tasks.position));
}
