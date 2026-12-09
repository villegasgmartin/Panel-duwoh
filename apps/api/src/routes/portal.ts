import type { PortalProjectDetailResponse, PortalProjectListResponse } from '@duwoh/shared';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { notFound, parseId, portalProjects } from '../auth/permissions.js';
import { requireAuth } from '../auth/plugin.js';
import { projects } from '../db/schema/index.js';
import { loadPortalProjects, loadPortalTasks } from '../resources/portal.js';
import type { RouteDeps } from './deps.js';

/**
 * Avance de proyectos en solo lectura. Lo usa el rol `client`; admin y members también, para ver
 * lo mismo que ve el cliente.
 */
export function portalRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate } = deps;
  const withSession = { preHandler: authenticate };

  app.get('/portal/projects', withSession, async (request): Promise<PortalProjectListResponse> => {
    const auth = requireAuth(request);
    return { projects: await loadPortalProjects(db, portalProjects(db, auth)) };
  });

  app.get(
    '/portal/projects/:id',
    withSession,
    async (request): Promise<PortalProjectDetailResponse> => {
      const auth = requireAuth(request);
      const id = parseId((request.params as { id?: unknown }).id, 'El proyecto');
      const [project] = await loadPortalProjects(
        db,
        and(eq(projects.id, id), portalProjects(db, auth)),
      );
      if (!project) throw notFound('El proyecto');
      return { project, tasks: await loadPortalTasks(db, id) };
    },
  );
}
