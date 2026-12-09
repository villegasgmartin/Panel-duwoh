import { RESOURCE_ERRORS, type AnyClient, type CreateClientRequest, type Ref } from '@duwoh/shared';
import { and, asc, eq, inArray, ne, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../db/client.js';
import {
  clientDomains,
  clientGoogleProfiles,
  clients,
  projects,
  users,
} from '../db/schema/index.js';
import { isUniqueViolation } from '../lib/db-errors.js';
import { AppError } from '../lib/errors.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Domain = { id: string; domain: string; isPrimary: boolean };
type Profile = { id: string; name: string; url: string };

const responsible = alias(users, 'responsible');

function groupBy<T extends { clientId: string }>(rows: T[]) {
  const map = new Map<string, Omit<T, 'clientId'>[]>();
  for (const { clientId, ...rest } of rows) map.set(clientId, [...(map.get(clientId) ?? []), rest]);
  return map;
}

async function loadChildren(db: Database, ids: string[]) {
  const [domains, profiles] = await Promise.all([
    db
      .select({
        clientId: clientDomains.clientId,
        id: clientDomains.id,
        domain: clientDomains.domain,
        isPrimary: clientDomains.isPrimary,
      })
      .from(clientDomains)
      .where(inArray(clientDomains.clientId, ids))
      .orderBy(asc(clientDomains.domain)),
    db
      .select({
        clientId: clientGoogleProfiles.clientId,
        id: clientGoogleProfiles.id,
        name: clientGoogleProfiles.name,
        url: clientGoogleProfiles.url,
      })
      .from(clientGoogleProfiles)
      .where(inArray(clientGoogleProfiles.clientId, ids))
      .orderBy(asc(clientGoogleProfiles.name)),
  ]);
  // El principal primero.
  const byClient = groupBy<Domain & { clientId: string }>(domains);
  for (const list of byClient.values())
    list.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  return { domains: byClient, profiles: groupBy<Profile & { clientId: string }>(profiles) };
}

/**
 * Clientes con sus dominios y fichas. `full`: ficha completa (admin). `limited`: solo nombre,
 * dominios y fichas (member). La respuesta limitada se arma desde cero, sin borrar campos.
 */
export async function loadClients(
  db: Database,
  view: 'full' | 'limited',
  where: SQL | undefined,
): Promise<AnyClient[]> {
  if (view === 'limited') {
    const rows = await db
      .select({ id: clients.id, name: clients.name })
      .from(clients)
      .where(where)
      .orderBy(asc(clients.name));
    if (rows.length === 0) return [];
    const children = await loadChildren(
      db,
      rows.map((row) => row.id),
    );
    return rows.map((row) => ({
      view: 'limited' as const,
      id: row.id,
      name: row.name,
      domains: children.domains.get(row.id) ?? [],
      googleProfiles: children.profiles.get(row.id) ?? [],
    }));
  }

  const rows = await db
    .select({ client: clients, responsibleName: responsible.name })
    .from(clients)
    .leftJoin(responsible, eq(responsible.id, clients.responsibleId))
    .where(where)
    .orderBy(asc(clients.name));
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.client.id);
  const [children, clientProjects] = await Promise.all([
    loadChildren(db, ids),
    db
      .select({ clientId: projects.clientId, id: projects.id, name: projects.name })
      .from(projects)
      .where(inArray(projects.clientId, ids))
      .orderBy(asc(projects.name)),
  ]);
  const projectsByClient = new Map<string, Ref[]>();
  for (const { clientId, id, name } of clientProjects) {
    if (clientId)
      projectsByClient.set(clientId, [...(projectsByClient.get(clientId) ?? []), { id, name }]);
  }

  return rows.map(({ client, responsibleName }) => ({
    view: 'full' as const,
    id: client.id,
    name: client.name,
    contactName: client.contactName,
    phone: client.phone,
    email: client.email,
    country: client.country,
    taxId: client.taxId,
    maintenanceType: client.maintenanceType,
    status: client.status,
    responsible:
      client.responsibleId && responsibleName !== null
        ? { id: client.responsibleId, name: responsibleName }
        : null,
    lastPaymentDate: client.lastPaymentDate,
    notes: client.notes,
    domains: children.domains.get(client.id) ?? [],
    googleProfiles: children.profiles.get(client.id) ?? [],
    projects: projectsByClient.get(client.id) ?? [],
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString(),
  }));
}

const invalid = (message: string) => new AppError(400, RESOURCE_ERRORS.VALIDATION_ERROR, message);
const domainTaken = (domain: string) =>
  new AppError(409, RESOURCE_ERRORS.DOMAIN_TAKEN, `El dominio ${domain} ya es de otro cliente.`);

/** El responsable tiene que ser un admin activo. */
export async function assertValidResponsible(db: Database | Tx, userId: string): Promise<void> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, 'admin'), eq(users.isActive, true)));
  if (!row) throw invalid('responsibleId: el responsable tiene que ser un admin activo.');
}

/** Reemplaza los dominios del cliente. Si ninguno es principal, el primero lo es. */
export async function replaceDomains(
  tx: Tx,
  clientId: string,
  domains: NonNullable<CreateClientRequest['domains']>,
): Promise<void> {
  if (domains.length > 0) {
    const names = domains.map((item) => item.domain);
    const [taken] = await tx
      .select({ domain: clientDomains.domain })
      .from(clientDomains)
      .where(and(inArray(clientDomains.domain, names), ne(clientDomains.clientId, clientId)));
    if (taken) throw domainTaken(taken.domain);
  }
  await tx.delete(clientDomains).where(eq(clientDomains.clientId, clientId));
  if (domains.length === 0) return;
  const hasPrimary = domains.some((item) => item.isPrimary);
  try {
    await tx.insert(clientDomains).values(
      domains.map((item, index) => ({
        clientId,
        domain: item.domain,
        isPrimary: hasPrimary ? item.isPrimary === true : index === 0,
      })),
    );
  } catch (error) {
    // Otro cliente lo cargó al mismo tiempo.
    if (isUniqueViolation(error, 'client_domains_domain_unique')) {
      throw new AppError(409, RESOURCE_ERRORS.DOMAIN_TAKEN, 'Algún dominio ya es de otro cliente.');
    }
    throw error;
  }
}

export async function replaceGoogleProfiles(
  tx: Tx,
  clientId: string,
  profiles: NonNullable<CreateClientRequest['googleProfiles']>,
): Promise<void> {
  await tx.delete(clientGoogleProfiles).where(eq(clientGoogleProfiles.clientId, clientId));
  if (profiles.length === 0) return;
  await tx
    .insert(clientGoogleProfiles)
    .values(profiles.map((profile) => ({ clientId, name: profile.name, url: profile.url })));
}
