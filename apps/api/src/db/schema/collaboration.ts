import { IMAGE_FORMATS, TASK_EVENT_TYPES, TIME_ENTRY_SOURCES } from '@duwoh/shared';
import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { tasks } from './resources.js';
import { users } from './users.js';

const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at('created_at').notNull().defaultNow();

export const taskEventType = pgEnum('task_event_type', TASK_EVENT_TYPES);
export const imageFormat = pgEnum('image_format', IMAGE_FORMATS);
export const timeEntrySource = pgEnum('time_entry_source', TIME_ENTRY_SOURCES);

export const taskComments = pgTable(
  'task_comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
    editedAt: at('edited_at'),
  },
  (t) => [index('task_comments_task_idx').on(t.taskId, t.createdAt)],
);

/** Historial de la tarea que se muestra junto a los comentarios. */
export const taskEvents = pgTable(
  'task_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    type: taskEventType('type').notNull(),
    fromValue: text('from_value'),
    toValue: text('to_value'),
    createdAt: createdAt(),
    /** Desempata eventos de la misma transacción (misma hora): el orden en que se registraron. */
    seq: integer('seq').generatedAlwaysAsIdentity(),
  },
  (t) => [index('task_events_task_idx').on(t.taskId, t.createdAt)],
);

/** Imágenes en Cloudinary, de la tarea o de un comentario. */
export const taskAttachments = pgTable(
  'task_attachments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    commentId: uuid('comment_id').references(() => taskComments.id, { onDelete: 'cascade' }),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    publicId: text('public_id').notNull(),
    url: text('url').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    format: imageFormat('format').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('task_attachments_public_id_key').on(t.publicId),
    index('task_attachments_task_idx').on(t.taskId),
    index('task_attachments_comment_idx').on(t.commentId),
  ],
);

export const timeEntries = pgTable(
  'time_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    startedAt: at('started_at').notNull(),
    /** null mientras el cronómetro corre. */
    endedAt: at('ended_at'),
    source: timeEntrySource('source').notNull(),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: at('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    // Un solo cronómetro corriendo por persona, garantizado por la base.
    uniqueIndex('time_entries_one_running_key')
      .on(t.userId)
      .where(sql`${t.endedAt} is null`),
    index('time_entries_task_idx').on(t.taskId),
    index('time_entries_user_started_idx').on(t.userId, t.startedAt),
  ],
);
