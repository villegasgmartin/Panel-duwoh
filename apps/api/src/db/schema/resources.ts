import {
  CLIENT_STATUSES,
  DEFAULT_PROJECT_COLOR,
  MAINTENANCE_TYPES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ChecklistItem,
} from '@duwoh/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  doublePrecision,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const maintenanceType = pgEnum('maintenance_type', MAINTENANCE_TYPES);
export const clientStatus = pgEnum('client_status', CLIENT_STATUSES);
export const projectType = pgEnum('project_type', PROJECT_TYPES);
export const projectStatus = pgEnum('project_status', PROJECT_STATUSES);
export const taskStatus = pgEnum('task_status', TASK_STATUSES);
export const taskPriority = pgEnum('task_priority', TASK_PRIORITIES);

export const clients = pgTable(
  'clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    contactName: text('contact_name'),
    phone: text('phone'),
    email: text('email'),
    country: text('country'),
    /** CUIT sin guiones, validado con su dígito verificador. */
    taxId: text('tax_id'),
    maintenanceType: maintenanceType('maintenance_type').notNull().default('ninguno'),
    status: clientStatus('status').notNull().default('activo'),
    /** Un admin activo. */
    responsibleId: uuid('responsible_id').references(() => users.id, { onDelete: 'set null' }),
    lastPaymentDate: date('last_payment_date'),
    notes: text('notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('clients_responsible_id_idx').on(t.responsibleId)],
);

export const clientDomains = pgTable(
  'client_domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    /** Un dominio pertenece a un solo cliente. */
    domain: text('domain').notNull(),
    isPrimary: boolean('is_primary').notNull().default(false),
  },
  (t) => [
    uniqueIndex('client_domains_domain_unique').on(t.domain),
    index('client_domains_client_id_idx').on(t.clientId),
    // A lo sumo un principal por cliente.
    uniqueIndex('client_domains_one_primary')
      .on(t.clientId)
      .where(sql`${t.isPrimary}`),
  ],
);

export const clientGoogleProfiles = pgTable(
  'client_google_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    url: text('url').notNull(),
  },
  (t) => [index('client_google_profiles_client_id_idx').on(t.clientId)],
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    description: text('description'),
    type: projectType('type').notNull().default('web'),
    status: projectStatus('status').notNull().default('activo'),
    color: text('color').notNull().default(DEFAULT_PROJECT_COLOR),
    logoUrl: text('logo_url'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('projects_client_id_idx').on(t.clientId)],
);

export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.userId] }),
    index('project_members_user_id_idx').on(t.userId),
  ],
);

/** Usuarios `client` invitados a seguir el avance de un proyecto (solo lectura). */
export const projectViewers = pgTable(
  'project_viewers',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.userId] }),
    index('project_viewers_user_id_idx').on(t.userId),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: taskStatus('status').notNull().default('en_progreso'),
    priority: taskPriority('priority'),
    dueDate: date('due_date'),
    /** Orden dentro de su proyecto y su columna (menor = más arriba). */
    position: doublePrecision('position').notNull(),
    checklist: jsonb('checklist').$type<ChecklistItem[]>().notNull().default([]),
    /** Si el cliente la ve en el avance del proyecto. */
    visibleToClient: boolean('visible_to_client').notNull().default(false),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('tasks_board_idx').on(t.projectId, t.status, t.position),
    index('tasks_assignee_id_idx').on(t.assigneeId),
  ],
);

export type ClientRow = typeof clients.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
