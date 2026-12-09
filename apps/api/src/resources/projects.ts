import { RESOURCE_ERRORS, type Project, type Ref } from '@duwoh/shared';
import { asc, count, eq, inArray, type SQL } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { clients, projectMembers, projects, tasks, users } from '../db/schema/index.js';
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

  const [members, counts] = await Promise.all([
    db
      .select({ projectId: projectMembers.projectId, id: users.id, name: users.name })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(inArray(projectMembers.projectId, ids))
      .orderBy(asc(users.name)),
    db
      .select({ projectId: tasks.projectId, status: tasks.status, total: count() })
      .from(tasks)
      .where(inArray(tasks.projectId, ids))
      .groupBy(tasks.projectId, tasks.status),
  ]);

  const membersBy = new Map<string, Ref[]>();
  for (const { projectId, id, name } of members) {
    membersBy.set(projectId, [...(membersBy.get(projectId) ?? []), { id, name }]);
  }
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
