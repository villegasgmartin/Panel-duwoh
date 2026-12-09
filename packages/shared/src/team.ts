import { z } from 'zod';
import { refSchema, requiredText, timestampSchema } from './common.js';
import { PASSWORD_MAX_LENGTH } from './password.js';
import { roleSchema } from './roles.js';
import { emailSchema } from './users.js';

export const userNameSchema = requiredText(100);

/** Alta por invitación: el usuario elige su contraseña desde el enlace del email. */
export const createUserRequestSchema = z.object({
  email: emailSchema,
  name: userNameSchema,
  role: roleSchema,
});
export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;

export const updateUserRequestSchema = z.object({
  email: emailSchema.optional(),
  name: userNameSchema.optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
});
export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>;

export const setUserProjectsRequestSchema = z.object({
  projectIds: z.array(z.uuid()).max(500),
});
export type SetUserProjectsRequest = z.infer<typeof setUserProjectsRequestSchema>;

/** Usuario tal como lo ve un admin. */
export const adminUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  role: roleSchema,
  isActive: z.boolean(),
  /** Todavía no eligió su contraseña. */
  invitationPending: z.boolean(),
  createdAt: timestampSchema,
  projects: z.array(refSchema),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const userListResponseSchema = z.object({ users: z.array(adminUserSchema) });
export type UserListResponse = z.infer<typeof userListResponseSchema>;

export const userResponseSchema = z.object({ user: adminUserSchema });
export type UserResponse = z.infer<typeof userResponseSchema>;

/** `GET /team`: a quién se le puede asignar una tarea. Solo id y nombre. */
export const teamResponseSchema = z.object({ team: z.array(refSchema) });
export type TeamResponse = z.infer<typeof teamResponseSchema>;

export const acceptInvitationRequestSchema = z.object({
  token: z.string().min(1).max(200),
  password: z.string().min(1, 'Ingresá la contraseña.').max(PASSWORD_MAX_LENGTH),
});
export type AcceptInvitationRequest = z.infer<typeof acceptInvitationRequestSchema>;
