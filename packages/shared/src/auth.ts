import { z } from 'zod';
import { PASSWORD_MAX_LENGTH } from './password.js';
import { roleSchema } from './roles.js';
import { emailSchema } from './users.js';

/** Contraseña tal como llega en un request: sin política (eso lo decide cada endpoint). */
const passwordInput = z.string().min(1, 'Ingresá la contraseña.').max(PASSWORD_MAX_LENGTH);

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: passwordInput,
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordRequestSchema = z.object({
  token: z.string().min(1).max(200),
  password: passwordInput,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const changePasswordRequestSchema = z.object({
  currentPassword: passwordInput,
  newPassword: passwordInput,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

/** Lo único que la API expone de un usuario autenticado. */
export const publicUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
});
export type PublicUser = z.infer<typeof publicUserSchema>;

export const authUserResponseSchema = z.object({ user: publicUserSchema });
export type AuthUserResponse = z.infer<typeof authUserResponseSchema>;

/** Códigos de error de auth (campo `error.code`). */
export const AUTH_ERRORS = {
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  SESSION_REVOKED: 'SESSION_REVOKED',
  SESSION_STALE: 'SESSION_STALE',
  RATE_LIMITED: 'RATE_LIMITED',
  INVALID_RESET_TOKEN: 'INVALID_RESET_TOKEN',
  INVALID_INVITATION: 'INVALID_INVITATION',
  WEAK_PASSWORD: 'WEAK_PASSWORD',
  GOOGLE_ACCOUNT: 'GOOGLE_ACCOUNT',
  FORBIDDEN_ORIGIN: 'FORBIDDEN_ORIGIN',
} as const;
export type AuthErrorCode = (typeof AUTH_ERRORS)[keyof typeof AUTH_ERRORS];
