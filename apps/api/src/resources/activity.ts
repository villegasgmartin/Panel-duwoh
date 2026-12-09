import type { ActivityItem, Attachment, Comment, TaskEventType } from '@duwoh/shared';
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../db/client.js';
import { taskAttachments, taskComments, taskEvents, users } from '../db/schema/index.js';
import { thumbnailUrl } from '../lib/cloudinary.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Executor = Database | Tx;

const uploader = alias(users, 'uploader');
const ref = (id: string | null, name: string | null) =>
  id !== null && name !== null ? { id, name } : null;

export interface NewTaskEvent {
  taskId: string;
  actorId: string;
  type: TaskEventType;
  from?: string | null;
  to?: string | null;
}

export async function recordTaskEvents(db: Executor, events: NewTaskEvent[]): Promise<void> {
  if (events.length === 0) return;
  await db.insert(taskEvents).values(
    events.map((event) => ({
      taskId: event.taskId,
      actorId: event.actorId,
      type: event.type,
      fromValue: event.from ?? null,
      toValue: event.to ?? null,
    })),
  );
}

/** Nombre del usuario (para guardar en el evento cómo se llamaba el responsable). */
export async function userName(db: Executor, id: string | null): Promise<string | null> {
  if (!id) return null;
  const [row] = await db.select({ name: users.name }).from(users).where(eq(users.id, id));
  return row?.name ?? null;
}

/** Imágenes con quien las subió, de la más vieja a la más nueva. */
export async function loadAttachments(db: Database, where: SQL | undefined): Promise<Attachment[]> {
  const rows = await db
    .select({ attachment: taskAttachments, uploaderName: uploader.name })
    .from(taskAttachments)
    .leftJoin(uploader, eq(uploader.id, taskAttachments.uploadedBy))
    .where(where)
    .orderBy(asc(taskAttachments.createdAt), asc(taskAttachments.id));
  return rows.map(({ attachment: a, uploaderName }) => ({
    id: a.id,
    taskId: a.taskId,
    commentId: a.commentId,
    url: a.url,
    thumbnailUrl: thumbnailUrl(a.url),
    width: a.width,
    height: a.height,
    bytes: a.bytes,
    format: a.format,
    uploadedBy: ref(a.uploadedBy, uploaderName),
    createdAt: a.createdAt.toISOString(),
  }));
}

/** Imágenes que no son de ningún comentario. */
export const taskLevelAttachments = (db: Database, taskId: string) =>
  loadAttachments(db, and(eq(taskAttachments.taskId, taskId), isNull(taskAttachments.commentId)));

export async function loadComments(db: Database, where: SQL | undefined): Promise<Comment[]> {
  const rows = await db
    .select({ comment: taskComments, authorName: users.name })
    .from(taskComments)
    .leftJoin(users, eq(users.id, taskComments.authorId))
    .where(where)
    .orderBy(asc(taskComments.createdAt), asc(taskComments.id));
  if (rows.length === 0) return [];
  const images = await loadAttachments(
    db,
    inArray(
      taskAttachments.commentId,
      rows.map((row) => row.comment.id),
    ),
  );
  return rows.map(({ comment: c, authorName }) => ({
    kind: 'comment' as const,
    id: c.id,
    taskId: c.taskId,
    author: ref(c.authorId, authorName),
    body: c.body,
    createdAt: c.createdAt.toISOString(),
    editedAt: c.editedAt?.toISOString() ?? null,
    attachments: images.filter((image) => image.commentId === c.id),
  }));
}

/** Comentarios y eventos de la tarea, del más viejo al más nuevo. */
export async function loadActivity(db: Database, taskId: string): Promise<ActivityItem[]> {
  const [comments, events] = await Promise.all([
    loadComments(db, eq(taskComments.taskId, taskId)),
    db
      .select({ event: taskEvents, actorName: users.name })
      .from(taskEvents)
      .leftJoin(users, eq(users.id, taskEvents.actorId))
      .where(eq(taskEvents.taskId, taskId))
      .orderBy(asc(taskEvents.createdAt), asc(taskEvents.seq)),
  ]);
  const items: ActivityItem[] = [
    ...comments,
    ...events.map(({ event: e, actorName }) => ({
      kind: 'event' as const,
      id: e.id,
      type: e.type,
      actor: ref(e.actorId, actorName),
      from: e.fromValue,
      to: e.toValue,
      createdAt: e.createdAt.toISOString(),
    })),
  ];
  // Estable: a igual hora, el evento (p. ej. "creó la tarea") va antes que el comentario.
  return items.sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) ||
      (a.kind === b.kind ? 0 : a.kind === 'event' ? -1 : 1),
  );
}
