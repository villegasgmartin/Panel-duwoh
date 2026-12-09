import { IMAGE_FORMATS, MAX_IMAGE_BYTES, type UploadSignatureResponse } from '@duwoh/shared';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { AppConfig } from '../config/env.js';

/*
 * Imágenes en Cloudinary con subida firmada: el archivo va directo del navegador a Cloudinary y
 * la API solo firma (quién sube y a qué carpeta) y verifica lo que Cloudinary devolvió. El
 * secreto nunca sale de este módulo.
 */

export interface ImageStorage {
  /** Parámetros firmados para subir a `folder`. `timestamp` en segundos. */
  signUpload(folder: string, timestamp: number): UploadSignatureResponse;
  /** ¿La respuesta de la subida (`public_id` + `version`) la firmó Cloudinary con nuestro secreto? */
  verifyUpload(publicId: string, version: number, signature: string): boolean;
  /** URL https de la imagen original. */
  urlFor(publicId: string, version: number, format: string): string;
  destroy(publicId: string, timestamp: number): Promise<void>;
}

type CloudinaryConfig = NonNullable<AppConfig['cloudinary']>;
type Fetch = typeof fetch;

const ALLOWED_FORMATS = IMAGE_FORMATS.join(',');

/** Firma de Cloudinary: parámetros ordenados `k=v&k=v` + secreto, en SHA-1 hex. */
export function cloudinarySignature(
  params: Record<string, string | number>,
  secret: string,
): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1')
    .update(payload + secret)
    .digest('hex');
}

/** Miniatura de hasta 400 px de ancho, en el formato que mejor soporte el navegador. */
export const thumbnailUrl = (url: string) =>
  url.replace('/image/upload/', '/image/upload/c_limit,w_400,q_auto,f_auto/');

export function createCloudinary(config: CloudinaryConfig, fetchFn: Fetch = fetch): ImageStorage {
  const { cloudName, apiKey, apiSecret } = config;
  return {
    signUpload(folder, timestamp) {
      const params = { allowed_formats: ALLOWED_FORMATS, folder, timestamp };
      return {
        cloudName,
        apiKey,
        timestamp,
        folder,
        allowedFormats: ALLOWED_FORMATS,
        maxBytes: MAX_IMAGE_BYTES,
        signature: cloudinarySignature(params, apiSecret),
      };
    },
    verifyUpload(publicId, version, signature) {
      const expected = cloudinarySignature({ public_id: publicId, version }, apiSecret);
      const a = Buffer.from(expected);
      const b = Buffer.from(signature);
      return a.length === b.length && timingSafeEqual(a, b);
    },
    urlFor(publicId, version, format) {
      return `https://res.cloudinary.com/${cloudName}/image/upload/v${version}/${publicId}.${format}`;
    },
    async destroy(publicId, timestamp) {
      const body = new URLSearchParams({
        public_id: publicId,
        timestamp: String(timestamp),
        api_key: apiKey,
        signature: cloudinarySignature({ public_id: publicId, timestamp }, apiSecret),
      });
      const res = await fetchFn(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
        method: 'POST',
        body,
      });
      // Sin el cuerpo: podría repetir parámetros de la llamada.
      if (!res.ok) throw new Error(`Cloudinary destroy respondió ${res.status}`);
    },
  };
}
