import type { AdminUser, Ref } from '@duwoh/shared';
import { and, asc, eq, inArray, ne, type SQL } from 'drizzle-orm';
import { invitationAccepted } from '../auth/invitations.js';
import type { Database } from '../db/client.js';
import { projectMembers, projectViewers, projects, users } from '../db/schema/index.js';

/** Usuarios tal como los ve un admin, con sus proyectos asignados. */
export async function loadAdminUsers(db: Database, where?: SQL): Promise<AdminUser[]> {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      hasPassword: invitationAccepted,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(where)
    .orderBy(asc(users.name), asc(users.email));
  if (rows.length === 0) return [];

  // Equipo: proyectos en los que trabaja. Cliente: proyectos cuyo avance sigue.
  const ids = rows.map((row) => row.id);
  const [members, viewers] = await Promise.all(
    [projectMembers, projectViewers].map((table) =>
      db
        .select({ userId: table.userId, id: projects.id, name: projects.name })
        .from(table)
        .innerJoin(projects, eq(projects.id, table.projectId))
        .where(inArray(table.userId, ids))
        .orderBy(asc(projects.name)),
    ),
  );
  const memberships = [...(members ?? []), ...(viewers ?? [])];

  const byUser = new Map<string, Ref[]>();
  for (const { userId, id, name } of memberships) {
    byUser.set(userId, [...(byUser.get(userId) ?? []), { id, name }]);
  }

  return rows.map(({ hasPassword, createdAt, ...user }) => ({
    ...user,
    invitationPending: !hasPassword,
    createdAt: createdAt.toISOString(),
    projects: byUser.get(user.id) ?? [],
  }));
}

export async function loadAdminUser(db: Database, id: string): Promise<AdminUser | null> {
  const [user] = await loadAdminUsers(db, eq(users.id, id));
  return user ?? null;
}

/** Usuarios a los que se les puede asignar una tarea: del equipo, activos y con la invitación aceptada. */
export const assignableUser = and(
  eq(users.isActive, true),
  ne(users.role, 'client'),
  invitationAccepted,
);

export async function isAssignableUser(db: Database, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), assignableUser));
  return row !== undefined;
}
