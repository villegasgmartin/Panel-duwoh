import { commentBodySchema, type ActivityResponse, type CommentResponse } from '@duwoh/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { forbidden, isAdmin, notFound, parseId, requireStaff } from '../auth/permissions.js';
import { requireAuth, type AuthContext } from '../auth/plugin.js';
import { taskAttachments, taskComments } from '../db/schema/index.js';
import { parseBody } from '../lib/validation.js';
import { loadActivity, loadComments } from '../resources/activity.js';
import { findTask } from '../resources/tasks.js';
import { scheduleImageCleanup } from './attachments.js';
import type { RouteDeps } from './deps.js';

export function commentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate, clock } = deps;
  const withSession = { preHandler: [authenticate, requireStaff] };

  async function getComment(id: string): Promise<CommentResponse> {
    const [comment] = await loadComments(db, eq(taskComments.id, id));
    if (!comment) throw notFound('El comentario');
    return { comment };
  }

  /** Comentario de una tarea a su alcance; si no, 404 (no revela que existe). */
  async function findComment(auth: AuthContext, id: string, { writable = false } = {}) {
    const [row] = await db
      .select({ taskId: taskComments.taskId, authorId: taskComments.authorId })
      .from(taskComments)
      .where(eq(taskComments.id, id));
    if (!row) throw notFound('El comentario');
    try {
      await findTask(db, auth, row.taskId, 'view');
    } catch {
      throw notFound('El comentario');
    }
    // El archivado se chequea aparte, para responder 403 y no 404.
    if (writable) await findTask(db, auth, row.taskId, 'view', { writable: true });
    return row;
  }

  app.get('/tasks/:id/comments', withSession, async (request): Promise<ActivityResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, id, 'view');
    return { items: await loadActivity(db, id) };
  });

  app.post('/tasks/:id/comments', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, id, 'view', { writable: true });
    const { body } = parseBody(commentBodySchema, request.body);
    const [created] = await db
      .insert(taskComments)
      .values({ taskId: id, authorId: auth.user.id, body })
      .returning({ id: taskComments.id });
    if (!created) throw new Error('no se pudo crear el comentario');
    return reply.code(201).send(await getComment(created.id));
  });

  app.patch('/comments/:id', withSession, async (request): Promise<CommentResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El comentario');
    const comment = await findComment(auth, id, { writable: true });
    // Editar un comentario es solo de su autor, ni siquiera de un admin.
    if (comment.authorId !== auth.user.id) throw forbidden();
    const { body } = parseBody(commentBodySchema, request.body);
    await db.update(taskComments).set({ body, editedAt: clock() }).where(eq(taskComments.id, id));
    return getComment(id);
  });

  app.delete('/comments/:id', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El comentario');
    const comment = await findComment(auth, id);
    if (comment.authorId !== auth.user.id && !isAdmin(auth)) throw forbidden();
    const images = await db
      .select({ publicId: taskAttachments.publicId })
      .from(taskAttachments)
      .where(eq(taskAttachments.commentId, id));
    // Las imágenes del comentario se borran con él (cascade).
    await db.delete(taskComments).where(eq(taskComments.id, id));
    scheduleImageCleanup(
      app,
      deps,
      images.map((image) => image.publicId),
    );
    return reply.code(204).send();
  });
}
