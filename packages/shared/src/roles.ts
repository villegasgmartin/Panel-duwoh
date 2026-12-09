import { z } from 'zod';

/** Roles de usuario. `client`: el cliente de Duwoh, solo ve el avance de sus proyectos. */
export const ROLES = ['admin', 'member', 'client'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** Roles del equipo de Duwoh (los que usan el panel). */
export const STAFF_ROLES = ['admin', 'member'] as const satisfies readonly Role[];
export type StaffRole = (typeof STAFF_ROLES)[number];
export const isStaffRole = (role: Role): role is StaffRole => role !== 'client';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  member: 'Equipo',
  client: 'Cliente',
};
