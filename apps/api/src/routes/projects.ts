import {
  PROJECT_MEMBER_EDITABLE_FIELDS,
  RESOURCE_ERRORS,
  createProjectRequestSchema,
  listProjectsQuerySchema,
  setProjectMembersRequestSchema,
  setProjectViewersRequestSchema,
  updateProjectRequestSchema,
  type ProjectListResponse,
  type ProjectResponse,
} from '@duwoh/shared';
import { and, eq, inArray, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  accessibleProject,
  forbidden,
  isAdmin,
  notFound,
  parseId,
  requireAdmin,
  requireStaff,
  visibleProjects,
} from '../auth/permissions.js';
import { requireAuth, type AuthContext } from '../auth/plugin.js';
import { projectMembers, projectViewers, projects, users } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { parseBody } from '../lib/validation.js';
import { assertClientExists, loadProjects } from '../resources/projects.js';
import { closeRunning, inProject } from '../resources/time.js';
import type { RouteDeps } from './deps.js';

const memberEditable = new Set<string>(PROJECT_MEMBER_EDITABLE_FIELDS);

export function projectRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, clock, authenticate } = deps;
  const adminOnly = { preHandler: [authenticate, requireAdmin] };
  const staff = { preHandler: [authenticate, requireStaff] };

  async function getProject(auth: AuthContext, id: string): Promise<ProjectResponse> {
    const [project] = await loadProjects(db, and(eq(projects.id, id), accessibleProject(db, auth)));
    if (!project) throw notFound('El proyecto');
    return { project };
  }

  app.get('/projects', staff, async (request): Promise<ProjectListResponse> => {
    const auth = requireAuth(request);
    const query = parseBody(listProjectsQuerySchema, request.query);
    const where = and(
      // `archived=true` solo tiene efecto para admin: un member nunca ve archivados.
      visibleProjects(db, auth, query.archived === true),
      query.status ? eq(projects.status, query.status) : undefined,
      query.clientId ? eq(projects.clientId, query.clientId) : undefined,
    );
    return { projects: await loadProjects(db, where) };
  });

  app.get('/projects/:id', staff, async (request) => {
    const id = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    return getProject(requireAuth(request), id);
  });

  app.post('/projects', adminOnly, async (request, reply) => {
    const body = parseBody(createProjectRequestSchema, request.body);
    if (body.clientId) await assertClientExists(db, body.clientId);
    const [created] = await db.insert(projects).values(body).returning({ id: projects.id });
    if (!created) throw new Error('no se pudo crear el proyecto');
    return reply.code(201).send(await getProject(requireAuth(request), created.id));
  });

  app.patch('/projects/:id', staff, async (request): Promise<ProjectResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    const { archived, ...data } = parseBody(updateProjectRequestSchema, request.body);

    // Primero el alcance (404), después qué campos puede tocar (403).
    const [current] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, id), accessibleProject(db, auth)));
    if (!current) throw notFound('El proyecto');

    const sent = Object.entries({ ...data, archived })
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);
    if (!isAdmin(auth) && sent.some((key) => !memberEditable.has(key))) throw forbidden();
    if (data.clientId) await assertClientExists(db, data.clientId);

    const changes = {
      ...data,
      ...(archived !== undefined && { archivedAt: archived ? clock() : null }),
    };
    if (sent.length > 0) {
      await db.transaction(async (tx) => {
        await tx.update(projects).set(changes).where(eq(projects.id, id));
        // En un proyecto archivado no se registra tiempo: se cortan los cronómetros que corrían.
        if (archived && changes.archivedAt)
          await closeRunning(tx, inProject(id), changes.archivedAt);
      });
    }
    return getProject(auth, id);
  });

  /**
   * Reemplaza los usuarios de un proyecto. `members`: equipo que trabaja en él (admin o member).
   * `viewers`: clientes que siguen el avance (rol client). Mezclarlos da 400.
   */
  async function replaceProjectUsers(
    projectId: string,
    userIds: string[],
    kind: 'members' | 'viewers',
  ) {
    const table = kind === 'members' ? projectMembers : projectViewers;
    const roleOk = kind === 'members' ? ne(users.role, 'client') : eq(users.role, 'client');
    await db.transaction(async (tx) => {
      const [project] = await tx
        .select({ id: projects.id })
        .from(projects)
        .where(eq(projects.id, projectId));
      if (!project) throw notFound('El proyecto');
      if (userIds.length > 0) {
        const found = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(inArray(users.id, userIds), roleOk));
        if (found.length !== userIds.length) {
          throw new AppError(
            400,
            RESOURCE_ERRORS.VALIDATION_ERROR,
            kind === 'members'
              ? 'Algún usuario no existe o es un cliente (los clientes van en viewers).'
              : 'Algún usuario no existe o no tiene el rol client.',
          );
        }
      }
      await tx.delete(table).where(eq(table.projectId, projectId));
      if (userIds.length > 0) {
        await tx.insert(table).values(userIds.map((userId) => ({ projectId, userId })));
      }
    });
  }

  app.put('/projects/:id/members', adminOnly, async (request): Promise<ProjectResponse> => {
    const id = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    const { userIds } = parseBody(setProjectMembersRequestSchema, request.body);
    await replaceProjectUsers(id, [...new Set(userIds)], 'members');
    return getProject(requireAuth(request), id);
  });

  app.put('/projects/:id/viewers', adminOnly, async (request): Promise<ProjectResponse> => {
    const id = parseId((request.params as { id?: unknown }).id, 'El proyecto');
    const { userIds } = parseBody(setProjectViewersRequestSchema, request.body);
    await replaceProjectUsers(id, [...new Set(userIds)], 'viewers');
    return getProject(requireAuth(request), id);
  });
}
