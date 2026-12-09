import { RESOURCE_ERRORS, type Project, type Ref } from '@duwoh/shared';
import { asc, count, eq, inArray, type SQL } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import {
  clients,
  projectMembers,
  projectViewers,
  projects,
  tasks,
  users,
} from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';

/** Proyectos con cliente, miembros y conteo de tareas por estado. */
export async function loadProjects(db: Database, where: SQL | undefined): Promise<Project[]> {
  const rows = await db
    .select({ project: projects, clientName: clients.name })
    .from(projects)
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .where(where)
    .orderBy(asc(projects.name));
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.project.id);

  const usersOf = (table: typeof projectMembers | typeof projectViewers) =>
    db
      .select({ projectId: table.projectId, id: users.id, name: users.name })
      .from(table)
      .innerJoin(users, eq(users.id, table.userId))
      .where(inArray(table.projectId, ids))
      .orderBy(asc(users.name));
  const [members, viewers, counts] = await Promise.all([
    usersOf(projectMembers),
    usersOf(projectViewers),
    db
      .select({ projectId: tasks.projectId, status: tasks.status, total: count() })
      .from(tasks)
      .where(inArray(tasks.projectId, ids))
      .groupBy(tasks.projectId, tasks.status),
  ]);

  const byProject = (list: { projectId: string; id: string; name: string }[]) => {
    const map = new Map<string, Ref[]>();
    for (const { projectId, id, name } of list) {
      map.set(projectId, [...(map.get(projectId) ?? []), { id, name }]);
    }
    return map;
  };
  const membersBy = byProject(members);
  const viewersBy = byProject(viewers);
  const countsBy = new Map<string, Record<string, number>>();
  for (const { projectId, status, total } of counts) {
    countsBy.set(projectId, { ...countsBy.get(projectId), [status]: total });
  }

  return rows.map(({ project, clientName }) => ({
    id: project.id,
    name: project.name,
    description: project.description,
    type: project.type,
    status: project.status,
    color: project.color,
    logoUrl: project.logoUrl,
    client:
      project.clientId && clientName !== null ? { id: project.clientId, name: clientName } : null,
    archivedAt: project.archivedAt?.toISOString() ?? null,
    members: membersBy.get(project.id) ?? [],
    viewers: viewersBy.get(project.id) ?? [],
    taskCounts: countsBy.get(project.id) ?? {},
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  }));
}

export async function assertClientExists(db: Database, clientId: string): Promise<void> {
  const [row] = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, clientId));
  if (!row) {
    throw new AppError(400, RESOURCE_ERRORS.VALIDATION_ERROR, 'clientId: el cliente no existe.');
  }
}
