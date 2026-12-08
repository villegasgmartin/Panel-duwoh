import type { z } from 'zod';
import { AppError } from './errors.js';

/** Valida un body con un schema de @duwoh/shared; si no cumple, 400 VALIDATION_ERROR. */
export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue?.path.join('.');
  const message = issue
    ? field
      ? `${field}: ${issue.message}`
      : issue.message
    : 'Datos inválidos.';
  throw new AppError(400, 'VALIDATION_ERROR', message);
}
