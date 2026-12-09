import { z } from 'zod';
import { attachmentSchema } from './attachments.js';
import { refSchema, requiredText, timestampSchema } from './common.js';

export const COMMENT_MAX_LENGTH = 5000;

export const commentBodySchema = z.object({ body: requiredText(COMMENT_MAX_LENGTH) });
export type CommentBody = z.infer<typeof commentBodySchema>;

export const commentSchema = z.object({
  kind: z.literal('comment'),
  id: z.uuid(),
  taskId: z.uuid(),
  author: refSchema.nullable(),
  body: z.string(),
  createdAt: timestampSchema,
  /** null hasta la primera edición. */
  editedAt: timestampSchema.nullable(),
  attachments: z.array(attachmentSchema),
});
export type Comment = z.infer<typeof commentSchema>;

/** Cambios de la tarea que se muestran junto a los comentarios. */
export const TASK_EVENT_TYPES = ['created', 'status', 'assignee'] as const;
export const taskEventTypeSchema = z.enum(TASK_EVENT_TYPES);
export type TaskEventType = z.infer<typeof taskEventTypeSchema>;

export const taskEventSchema = z.object({
  kind: z.literal('event'),
  id: z.uuid(),
  type: taskEventTypeSchema,
  actor: refSchema.nullable(),
  /** `status`: el estado (`en_progreso`…). `assignee`: el nombre del responsable o null. */
  from: z.string().nullable(),
  to: z.string().nullable(),
  createdAt: timestampSchema,
});
export type TaskEvent = z.infer<typeof taskEventSchema>;

export const activityItemSchema = z.discriminatedUnion('kind', [commentSchema, taskEventSchema]);
export type ActivityItem = z.infer<typeof activityItemSchema>;

/** Comentarios y eventos de una tarea, del más viejo al más nuevo. */
export const activityResponseSchema = z.object({ items: z.array(activityItemSchema) });
export type ActivityResponse = z.infer<typeof activityResponseSchema>;

export const commentResponseSchema = z.object({ comment: commentSchema });
export type CommentResponse = z.infer<typeof commentResponseSchema>;
