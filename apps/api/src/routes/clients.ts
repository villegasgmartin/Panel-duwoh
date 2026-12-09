import {
  createClientRequestSchema,
  listClientsQuerySchema,
  updateClientRequestSchema,
  type ClientListResponse,
  type ClientResponse,
} from '@duwoh/shared';
import { and, eq, exists, ilike, inArray, or, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  forbidden,
  isAdmin,
  memberClientIds,
  notFound,
  parseId,
  requireAdmin,
} from '../auth/permissions.js';
import { requireAuth, type AuthContext } from '../auth/plugin.js';
import type { Database } from '../db/client.js';
import { clientDomains, clients } from '../db/schema/index.js';
import { containsPattern } from '../lib/db-errors.js';
import { parseBody } from '../lib/validation.js';
import {
  assertValidResponsible,
  loadClients,
  replaceDomains,
  replaceGoogleProfiles,
} from '../resources/clients.js';
import type { RouteDeps } from './deps.js';

/** Clientes visibles: admin, todos; member, los de sus proyectos (no archivados). */
function visibleClients(db: Database, auth: AuthContext): SQL | undefined {
  return isAdmin(auth) ? undefined : inArray(clients.id, memberClientIds(db, auth));
}

const viewFor = (auth: AuthContext) => (isAdmin(auth) ? 'full' : 'limited');

export function clientRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate } = deps;
  const adminOnly = { preHandler: [authenticate, requireAdmin] };

  async function getClient(auth: AuthContext, id: string): Promise<ClientResponse> {
    const [client] = await loadClients(
      db,
      viewFor(auth),
      and(eq(clients.id, id), visibleClients(db, auth)),
    );
    if (!client) throw notFound('El cliente');
    return { client };
  }

  app.get(
    '/clients',
    { preHandler: authenticate },
    async (request): Promise<ClientListResponse> => {
      const auth = requireAuth(request);
      const query = parseBody(listClientsQuerySchema, request.query);
      // Filtrar por estado, mantenimiento o responsable revelaría esos datos: solo admin.
      if (!isAdmin(auth) && (query.status || query.maintenanceType || query.responsibleId)) {
        throw forbidden();
      }
      const search = query.q
        ? or(
            ilike(clients.name, containsPattern(query.q)),
            exists(
              db
                .select({ id: clientDomains.id })
                .from(clientDomains)
                .where(
                  and(
                    eq(clientDomains.clientId, clients.id),
                    ilike(clientDomains.domain, containsPattern(query.q)),
                  ),
                ),
            ),
          )
        : undefined;
      const where = and(
        visibleClients(db, auth),
        query.status ? eq(clients.status, query.status) : undefined,
        query.maintenanceType ? eq(clients.maintenanceType, query.maintenanceType) : undefined,
        query.responsibleId ? eq(clients.responsibleId, query.responsibleId) : undefined,
        search,
      );
      return { clients: await loadClients(db, viewFor(auth), where) };
    },
  );

  app.get('/clients/:id', { preHandler: authenticate }, async (request) => {
    const id = parseId((request.params as { id?: unknown }).id, 'El cliente');
    return getClient(requireAuth(request), id);
  });

  app.post('/clients', adminOnly, async (request, reply) => {
    const { domains, googleProfiles, ...data } = parseBody(createClientRequestSchema, request.body);
    if (data.responsibleId) await assertValidResponsible(db, data.responsibleId);

    const id = await db.transaction(async (tx) => {
      const [created] = await tx.insert(clients).values(data).returning({ id: clients.id });
      if (!created) throw new Error('no se pudo crear el cliente');
      await replaceDomains(tx, created.id, domains ?? []);
      await replaceGoogleProfiles(tx, created.id, googleProfiles ?? []);
      return created.id;
    });
    return reply.code(201).send(await getClient(requireAuth(request), id));
  });

  app.patch('/clients/:id', adminOnly, async (request): Promise<ClientResponse> => {
    const id = parseId((request.params as { id?: unknown }).id, 'El cliente');
    const { domains, googleProfiles, ...data } = parseBody(updateClientRequestSchema, request.body);
    if (data.responsibleId) await assertValidResponsible(db, data.responsibleId);

    await db.transaction(async (tx) => {
      const [current] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id));
      if (!current) throw notFound('El cliente');
      if (Object.values(data).some((value) => value !== undefined)) {
        await tx.update(clients).set(data).where(eq(clients.id, id));
      }
      if (domains) await replaceDomains(tx, id, domains);
      if (googleProfiles) await replaceGoogleProfiles(tx, id, googleProfiles);
    });
    return getClient(requireAuth(request), id);
  });
}
