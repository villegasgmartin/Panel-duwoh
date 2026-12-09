import {
  MAX_TASK_ATTACHMENTS,
  RESOURCE_ERRORS,
  registerAttachmentRequestSchema,
  type AttachmentListResponse,
  type FeaturesResponse,
  type UploadSignatureResponse,
} from '@duwoh/shared';
import { count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { forbidden, isAdmin, notFound, parseId, requireStaff } from '../auth/permissions.js';
import { requireAuth } from '../auth/plugin.js';
import { taskAttachments, taskComments } from '../db/schema/index.js';
import { isUniqueViolation } from '../lib/db-errors.js';
import { AppError } from '../lib/errors.js';
import type { ImageStorage } from '../lib/cloudinary.js';
import { parseBody } from '../lib/validation.js';
import { loadAttachments, taskLevelAttachments } from '../resources/activity.js';
import { findTask } from '../resources/tasks.js';
import type { RouteDeps } from './deps.js';

/** Carpeta de Cloudinary de cada tarea: la firma la fija y el registro la exige. */
export const taskFolder = (taskId: string) => `panel-duwoh/tasks/${taskId}`;

const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

/**
 * Borra imágenes de Cloudinary después de responder. Si Cloudinary falla, el registro ya se
 * borró igual: queda en el log para limpiarlo a mano.
 */
export function scheduleImageCleanup(
  app: FastifyInstance,
  deps: Pick<RouteDeps, 'images' | 'background' | 'clock'>,
  publicIds: string[],
): void {
  const { images } = deps;
  if (!images || publicIds.length === 0) return;
  deps.background.run(
    async () => {
      for (const publicId of publicIds) await images.destroy(publicId, seconds(deps.clock()));
    },
    (err) => app.log.error({ err, publicIds }, 'no se pudieron borrar imágenes de Cloudinary'),
  );
}

export function attachmentRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, authenticate, clock } = deps;
  const withSession = { preHandler: [authenticate, requireStaff] };

  function storage(): ImageStorage {
    if (!deps.images) {
      throw new AppError(
        503,
        RESOURCE_ERRORS.UPLOADS_DISABLED,
        'La subida de imágenes no está configurada.',
      );
    }
    return deps.images;
  }

  async function assertBelowLimit(taskId: string): Promise<void> {
    const [row] = await db
      .select({ total: count() })
      .from(taskAttachments)
      .where(eq(taskAttachments.taskId, taskId));
    if ((row?.total ?? 0) >= MAX_TASK_ATTACHMENTS) {
      throw new AppError(
        409,
        RESOURCE_ERRORS.ATTACHMENT_LIMIT,
        `La tarea ya tiene ${MAX_TASK_ATTACHMENTS} imágenes. Borrá alguna para subir otra.`,
      );
    }
  }

  const invalid = (message: string) => new AppError(400, RESOURCE_ERRORS.VALIDATION_ERROR, message);

  app.get('/features', { preHandler: authenticate }, async (): Promise<FeaturesResponse> => {
    return { uploads: deps.images !== undefined };
  });

  app.post(
    '/tasks/:id/attachments/signature',
    withSession,
    async (request): Promise<UploadSignatureResponse> => {
      const auth = requireAuth(request);
      const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
      await findTask(db, auth, id, 'view', { writable: true });
      const images = storage();
      await assertBelowLimit(id);
      return images.signUpload(taskFolder(id), seconds(clock()));
    },
  );

  app.get(
    '/tasks/:id/attachments',
    withSession,
    async (request): Promise<AttachmentListResponse> => {
      const auth = requireAuth(request);
      const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
      await findTask(db, auth, id, 'view');
      return { attachments: await taskLevelAttachments(db, id) };
    },
  );

  app.post('/tasks/:id/attachments', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La tarea');
    await findTask(db, auth, id, 'view', { writable: true });
    const images = storage();
    const body = parseBody(registerAttachmentRequestSchema, request.body);

    if (!images.verifyUpload(body.publicId, body.version, body.signature)) {
      throw invalid('signature: la imagen no viene de una subida firmada por el panel.');
    }
    if (!body.publicId.startsWith(`${taskFolder(id)}/`)) {
      throw invalid('publicId: la imagen no es de esta tarea.');
    }
    if (body.commentId) {
      const [comment] = await db
        .select({ taskId: taskComments.taskId, authorId: taskComments.authorId })
        .from(taskComments)
        .where(eq(taskComments.id, body.commentId));
      if (!comment || comment.taskId !== id || comment.authorId !== auth.user.id) {
        throw invalid('commentId: el comentario no es tuyo o no es de esta tarea.');
      }
    }
    await assertBelowLimit(id);

    let created: { id: string } | undefined;
    try {
      [created] = await db
        .insert(taskAttachments)
        .values({
          taskId: id,
          commentId: body.commentId ?? null,
          uploadedBy: auth.user.id,
          publicId: body.publicId,
          url: images.urlFor(body.publicId, body.version, body.format),
          width: body.width,
          height: body.height,
          bytes: body.bytes,
          format: body.format,
        })
        .returning({ id: taskAttachments.id });
    } catch (error) {
      if (isUniqueViolation(error)) throw invalid('publicId: esa imagen ya está registrada.');
      throw error;
    }
    if (!created) throw new Error('no se pudo registrar la imagen');
    const [attachment] = await loadAttachments(db, eq(taskAttachments.id, created.id));
    return reply.code(201).send({ attachment });
  });

  app.delete('/attachments/:id', withSession, async (request, reply) => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'La imagen');
    const [row] = await db
      .select({
        taskId: taskAttachments.taskId,
        uploadedBy: taskAttachments.uploadedBy,
        publicId: taskAttachments.publicId,
      })
      .from(taskAttachments)
      .where(eq(taskAttachments.id, id));
    if (!row) throw notFound('La imagen');
    try {
      await findTask(db, auth, row.taskId, 'view');
    } catch {
      throw notFound('La imagen');
    }
    if (row.uploadedBy !== auth.user.id && !isAdmin(auth)) throw forbidden();
    await db.delete(taskAttachments).where(eq(taskAttachments.id, id));
    scheduleImageCleanup(app, deps, [row.publicId]);
    return reply.code(204).send();
  });
}
