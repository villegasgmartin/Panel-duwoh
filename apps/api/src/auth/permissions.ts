import { RESOURCE_ERRORS, isStaffRole } from '@duwoh/shared';
import { and, eq, inArray, isNotNull, isNull, or, type SQL } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Database } from '../db/client.js';
import { projectMembers, projectViewers, projects, tasks } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { requireAuth, type AuthContext } from './plugin.js';

/*
 * Permisos de los recursos. Reglas:
 * - lo que es solo de admin responde 403 a un member;
 * - lo que está fuera del alcance de un member responde 404, como si no existiera.
 * Las condiciones de este archivo se usan en las consultas: un member nunca recibe filas ajenas.
 */

export const isAdmin = (auth: AuthContext) => auth.user.role === 'admin';

export const forbidden = (message = 'No tenés permiso para esta acción.') =>
  new AppError(403, RESOURCE_ERRORS.FORBIDDEN, message);

export const notFound = (what = 'El recurso') =>
  new AppError(404, RESOURCE_ERRORS.NOT_FOUND, `${what} no existe.`);

/** preHandler para rutas solo de admin. Va después de `authenticate`. */
export async function requireAdmin(request: FastifyRequest): Promise<void> {
  if (!isAdmin(requireAuth(request))) throw forbidden();
}

const idSchema = z.uuid();

/**
 * preHandler de las rutas del equipo (admin o member). Va después de `authenticate`.
 * Un `client` solo usa `/portal` y `/me`: así no hereda nada del rol member por error.
 */
export async function requireStaff(request: FastifyRequest): Promise<void> {
  if (!isStaffRole(requireAuth(request).user.role)) throw forbidden();
}

/** Id de la URL. Si no es un uuid, 404 (no 400 ni 500): no revela nada. */
export function parseId(value: unknown, what?: string): string {
  const result = idSchema.safeParse(value);
  if (!result.success) throw notFound(what);
  return result.data;
}

/** Ids de los proyectos de los que el usuario es miembro. */
function memberProjectIds(db: Database, userId: string) {
  return db
    .select({ id: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId));
}

/**
 * Proyectos visibles. Admin: todos (los archivados, solo si `includeArchived`).
 * Member: los suyos, nunca archivados.
 */
export function visibleProjects(
  db: Database,
  auth: AuthContext,
  includeArchived = false,
): SQL | undefined {
  if (isAdmin(auth)) return includeArchived ? undefined : isNull(projects.archivedAt);
  return and(isNull(projects.archivedAt), inArray(projects.id, memberProjectIds(db, auth.user.id)));
}

/** Para chequear un proyecto puntual: admin ve también los archivados. */
export const accessibleProject = (db: Database, auth: AuthContext) =>
  visibleProjects(db, auth, true);

/**
 * Tareas (con `projects` en el join):
 * - `view` y `edit`: las de sus proyectos y las que tiene asignadas, de proyectos no archivados;
 * - `delete`: solo las de sus proyectos.
 * Admin: todas (`includeArchived` decide si entran las de proyectos archivados).
 */
export function visibleTasks(
  db: Database,
  auth: AuthContext,
  action: 'view' | 'edit' | 'delete',
  includeArchived = false,
): SQL | undefined {
  if (isAdmin(auth)) return includeArchived ? undefined : isNull(projects.archivedAt);
  const inMyProjects = inArray(tasks.projectId, memberProjectIds(db, auth.user.id));
  const scope =
    action === 'delete' ? inMyProjects : or(inMyProjects, eq(tasks.assigneeId, auth.user.id));
  return and(isNull(projects.archivedAt), scope);
}

/** Ids de los clientes de los proyectos visibles del member. */
export function memberClientIds(db: Database, auth: AuthContext) {
  return db
    .select({ id: projects.clientId })
    .from(projects)
    .where(and(isNotNull(projects.clientId), visibleProjects(db, auth)));
}

/**
 * Proyectos que el usuario puede ver en modo avance (`/portal`), nunca archivados.
 * Admin: todos. Member: los suyos. Client: a los que fue invitado.
 */
export function portalProjects(db: Database, auth: AuthContext): SQL | undefined {
  if (auth.user.role !== 'client') return visibleProjects(db, auth);
  const invited = db
    .select({ id: projectViewers.projectId })
    .from(projectViewers)
    .where(eq(projectViewers.userId, auth.user.id));
  return and(isNull(projects.archivedAt), inArray(projects.id, invited));
}
