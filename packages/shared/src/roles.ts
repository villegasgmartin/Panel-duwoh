import { z } from 'zod';

/** Roles de usuario. Preparado para sumar `client` en una fase posterior. */
export const ROLES = ['admin', 'member'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;
