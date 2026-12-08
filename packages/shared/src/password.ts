import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 12;
/** Tope para no hashear entradas gigantes (Argon2 es caro a propósito). */
export const PASSWORD_MAX_LENGTH = 256;
/** Puntaje mínimo de zxcvbn (0–4). Se chequea con `checkPasswordStrength` de `@duwoh/shared/password-strength`. */
export const PASSWORD_MIN_SCORE = 3;

/** Reglas de forma de la contraseña. La fortaleza (zxcvbn) se valida aparte para no cargar diccionarios en cada import. */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .max(
    PASSWORD_MAX_LENGTH,
    `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`,
  );
