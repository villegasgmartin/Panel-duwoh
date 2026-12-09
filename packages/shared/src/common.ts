import { z } from 'zod';

/** Códigos de error de los recursos (campo `error.code`). */
export const RESOURCE_ERRORS = {
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  DOMAIN_TAKEN: 'DOMAIN_TAKEN',
  SELF_CHANGE: 'SELF_CHANGE',
  INVITATION_NOT_PENDING: 'INVITATION_NOT_PENDING',
  ROLE_CHANGE_NOT_ALLOWED: 'ROLE_CHANGE_NOT_ALLOWED',
  /** La subida de imágenes no está configurada (faltan las variables de Cloudinary). */
  UPLOADS_DISABLED: 'UPLOADS_DISABLED',
  ATTACHMENT_LIMIT: 'ATTACHMENT_LIMIT',
  NO_RUNNING_TIMER: 'NO_RUNNING_TIMER',
  TIMER_RUNNING: 'TIMER_RUNNING',
  TIME_ENTRY_OVERLAP: 'TIME_ENTRY_OVERLAP',
} as const;
export type ResourceErrorCode = (typeof RESOURCE_ERRORS)[keyof typeof RESOURCE_ERRORS];

/** Texto obligatorio de una línea: sin espacios en los bordes. */
export const requiredText = (max: number) =>
  z.string().trim().min(1, 'No puede quedar vacío.').max(max, `Hasta ${max} caracteres.`);

/** Texto opcional: vacío o solo espacios se guarda como null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Hasta ${max} caracteres.`)
    .transform((value) => (value === '' ? null : value))
    .nullable();

/** Fecha sin hora, `YYYY-MM-DD`. */
export const isoDateSchema = z.iso.date('Fecha inválida (AAAA-MM-DD).');

/** URL `https://`. */
export const httpsUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .pipe(z.url({ protocol: /^https$/, message: 'Tiene que ser una URL https://.' }));

/** Booleano de query string: `true` o `false`. */
export const queryBooleanSchema = z.enum(['true', 'false']).transform((value) => value === 'true');

/** Búsqueda libre de los listados. */
export const searchQuerySchema = z.string().trim().min(1).max(200);

/** Referencia mínima a otro recurso. */
export const refSchema = z.object({ id: z.uuid(), name: z.string() });
export type Ref = z.infer<typeof refSchema>;

/** Fecha y hora en ISO 8601, como las devuelve la API. */
export const timestampSchema = z.string();
