import type { AdminUser, Client, ClientLimited, Project } from '@duwoh/shared';

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

export function adminUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: uuid(),
    email: 'persona@duwoh.test',
    name: 'Persona',
    role: 'member',
    isActive: true,
    invitationPending: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    projects: [],
    ...overrides,
  };
}

export function fullClient(overrides: Partial<Client> = {}): Client {
  return {
    view: 'full',
    id: uuid(),
    name: 'Panadería Sol',
    contactName: 'Laura',
    phone: null,
    email: null,
    country: 'Argentina',
    taxId: null,
    maintenanceType: 'tecnico',
    status: 'activo',
    responsible: null,
    lastPaymentDate: '2026-12-01',
    notes: null,
    domains: [{ id: uuid(), domain: 'panaderiasol.com.ar', isPrimary: true }],
    googleProfiles: [],
    projects: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

export function limitedClient(overrides: Partial<ClientLimited> = {}): ClientLimited {
  return {
    view: 'limited',
    id: uuid(),
    name: 'Panadería Sol',
    domains: [{ id: uuid(), domain: 'panaderiasol.com.ar', isPrimary: true }],
    googleProfiles: [],
    ...overrides,
  };
}

export function project(overrides: Partial<Project> = {}): Project {
  return {
    id: uuid(),
    name: 'Web Sol',
    description: null,
    type: 'web',
    status: 'activo',
    color: '#2E1941',
    logoUrl: null,
    client: null,
    archivedAt: null,
    members: [],
    viewers: [],
    taskCounts: {},
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}
