import { z } from 'zod';
import { refSchema, timestampSchema } from './common.js';

/** Formatos de imagen aceptados, como los nombra Cloudinary (`jpeg` llega como `jpg`). */
export const IMAGE_FORMATS = ['jpg', 'png', 'webp', 'gif'] as const;
export const imageFormatSchema = z.enum(IMAGE_FORMATS);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_TASK_ATTACHMENTS = 20;

/** Qué funciones opcionales están configuradas en esta instalación. */
export const featuresResponseSchema = z.object({ uploads: z.boolean() });
export type FeaturesResponse = z.infer<typeof featuresResponseSchema>;

/** Datos para subir un archivo directo a Cloudinary (subida firmada). */
export const uploadSignatureResponseSchema = z.object({
  cloudName: z.string(),
  apiKey: z.string(),
  timestamp: z.number().int(),
  signature: z.string(),
  folder: z.string(),
  /** Lista separada por comas, como la espera Cloudinary. */
  allowedFormats: z.string(),
  maxBytes: z.number().int(),
});
export type UploadSignatureResponse = z.infer<typeof uploadSignatureResponseSchema>;

/** Lo que devolvió Cloudinary al subir, para registrar la imagen. La API verifica la firma. */
export const registerAttachmentRequestSchema = z.object({
  publicId: z.string().min(1).max(300),
  version: z.number().int().positive(),
  signature: z.string().regex(/^[0-9a-f]{40}$/, 'Firma inválida.'),
  width: z.number().int().positive().max(50_000),
  height: z.number().int().positive().max(50_000),
  bytes: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_BYTES, `Hasta ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`),
  format: imageFormatSchema,
  /** Si es la imagen de un comentario (de la misma tarea y del mismo autor). */
  commentId: z.uuid().optional(),
});
export type RegisterAttachmentRequest = z.infer<typeof registerAttachmentRequestSchema>;

export const attachmentSchema = z.object({
  id: z.uuid(),
  taskId: z.uuid(),
  commentId: z.uuid().nullable(),
  /** URL https de la imagen original. */
  url: z.string(),
  /** Miniatura de 400 px de ancho. */
  thumbnailUrl: z.string(),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  format: imageFormatSchema,
  uploadedBy: refSchema.nullable(),
  createdAt: timestampSchema,
});
export type Attachment = z.infer<typeof attachmentSchema>;

export const attachmentResponseSchema = z.object({ attachment: attachmentSchema });
export type AttachmentResponse = z.infer<typeof attachmentResponseSchema>;

export const attachmentListResponseSchema = z.object({ attachments: z.array(attachmentSchema) });
export type AttachmentListResponse = z.infer<typeof attachmentListResponseSchema>;
