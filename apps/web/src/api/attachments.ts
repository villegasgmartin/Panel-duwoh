import {
  IMAGE_FORMATS,
  MAX_IMAGE_BYTES,
  attachmentListResponseSchema,
  attachmentResponseSchema,
  featuresResponseSchema,
  uploadSignatureResponseSchema,
  type Attachment,
  type FeaturesResponse,
} from '@duwoh/shared';
import { z } from 'zod';
import { ApiRequestError } from './client';
import { api } from './client';

let features: Promise<FeaturesResponse> | null = null;

/** Funciones opcionales de la instalación. Se pide una sola vez por carga de la página. */
export function getFeatures(): Promise<FeaturesResponse> {
  features ??= api
    .request('/features', { schema: featuresResponseSchema })
    .catch((err: unknown) => {
      features = null;
      throw err;
    });
  return features;
}

export async function listTaskAttachments(taskId: string): Promise<Attachment[]> {
  const { attachments } = await api.request(`/tasks/${taskId}/attachments`, {
    schema: attachmentListResponseSchema,
  });
  return attachments;
}

export function deleteAttachment(id: string): Promise<void> {
  return api.request(`/attachments/${id}`, { method: 'DELETE' });
}

const ACCEPTED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
/** Para el `accept` del input de archivos. */
export const IMAGE_ACCEPT = Object.keys(ACCEPTED_TYPES).join(',');

/** Chequeo previo a subir: formato y tamaño. Devuelve el error o null. */
export function imageProblem(file: File): string | null {
  const format = ACCEPTED_TYPES[file.type];
  if (!format || !(IMAGE_FORMATS as readonly string[]).includes(format)) {
    return `"${file.name}": solo imágenes JPG, PNG, WebP o GIF.`;
  }
  if (file.size > MAX_IMAGE_BYTES) return `"${file.name}": pesa más de 10 MB.`;
  return null;
}

/** Respuesta de Cloudinary a la subida (solo lo que se usa). */
const cloudinaryUploadSchema = z.object({
  public_id: z.string(),
  version: z.number(),
  signature: z.string(),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  format: z.string(),
});

/**
 * Sube una imagen: la API firma, el navegador sube directo a Cloudinary y la API registra el
 * resultado (verificando la firma). `commentId`: la imagen va en ese comentario.
 */
export async function uploadImage(
  taskId: string,
  file: File,
  commentId?: string,
): Promise<Attachment> {
  const problem = imageProblem(file);
  if (problem) throw new ApiRequestError('VALIDATION_ERROR', problem, 400);
  const signed = await api.request(`/tasks/${taskId}/attachments/signature`, {
    method: 'POST',
    schema: uploadSignatureResponseSchema,
  });

  const form = new FormData();
  form.set('file', file);
  form.set('api_key', signed.apiKey);
  form.set('timestamp', String(signed.timestamp));
  form.set('signature', signed.signature);
  form.set('folder', signed.folder);
  form.set('allowed_formats', signed.allowedFormats);
  let uploaded: z.infer<typeof cloudinaryUploadSchema>;
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(String(res.status));
    uploaded = cloudinaryUploadSchema.parse(await res.json());
  } catch {
    throw new ApiRequestError('UPLOAD_FAILED', `No se pudo subir "${file.name}".`, 0);
  }

  const { attachment } = await api.request(`/tasks/${taskId}/attachments`, {
    method: 'POST',
    body: {
      publicId: uploaded.public_id,
      version: uploaded.version,
      signature: uploaded.signature,
      width: uploaded.width,
      height: uploaded.height,
      bytes: uploaded.bytes,
      format: uploaded.format,
      ...(commentId && { commentId }),
    },
    schema: attachmentResponseSchema,
  });
  return attachment;
}
