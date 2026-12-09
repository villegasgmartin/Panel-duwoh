import { z } from 'zod';
import {
  httpsUrlSchema,
  optionalText,
  queryBooleanSchema,
  refSchema,
  requiredText,
  timestampSchema,
} from './common.js';

export const PROJECT_TYPES = ['web', 'mobile', 'web_mobile'] as const;
export const projectTypeSchema = z.enum(PROJECT_TYPES);
export type ProjectType = z.infer<typeof projectTypeSchema>;
export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  web: 'Web',
  mobile: 'Mobile',
  web_mobile: 'Web + Mobile',
};

export const PROJECT_STATUSES = ['activo', 'pausado', 'finalizado'] as const;
export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  activo: 'Activo',
  pausado: 'Pausado',
  finalizado: 'Finalizado',
};

/** Color por defecto de un proyecto (el primero de la paleta de CodeDesk). */
export const DEFAULT_PROJECT_COLOR = '#2563EB';

/** HEX `#RRGGBB`, guardado en mayúsculas. */
export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'El color tiene que ser un HEX válido (#RRGGBB).')
  .transform((value) => value.toUpperCase());

/** Lo que un member asignado puede editar de su proyecto. */
export const PROJECT_MEMBER_EDITABLE_FIELDS = [
  'name',
  'description',
  'type',
  'status',
  'color',
] as const;

const projectFields = {
  name: requiredText(200),
  description: optionalText(5000).optional(),
  type: projectTypeSchema.optional(),
  status: projectStatusSchema.optional(),
  color: hexColorSchema.optional(),
  clientId: z.uuid().nullable().optional(),
  logoUrl: httpsUrlSchema.nullable().optional(),
};

export const createProjectRequestSchema = z.object(projectFields);
export type CreateProjectRequest = z.infer<typeof createProjectRequestSchema>;

export const updateProjectRequestSchema = z.object({
  ...projectFields,
  name: projectFields.name.optional(),
  archived: z.boolean().optional(),
});
export type UpdateProjectRequest = z.infer<typeof updateProjectRequestSchema>;

export const setProjectMembersRequestSchema = z.object({
  userIds: z.array(z.uuid()).max(200),
});
export type SetProjectMembersRequest = z.infer<typeof setProjectMembersRequestSchema>;

/** Clientes (usuarios `client`) que siguen el avance del proyecto. */
export const setProjectViewersRequestSchema = z.object({
  userIds: z.array(z.uuid()).max(200),
});
export type SetProjectViewersRequest = z.infer<typeof setProjectViewersRequestSchema>;

export const listProjectsQuerySchema = z.object({
  status: projectStatusSchema.optional(),
  clientId: z.uuid().optional(),
  /** Solo admin: incluye los archivados. */
  archived: queryBooleanSchema.optional(),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export const projectSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  type: projectTypeSchema,
  status: projectStatusSchema,
  color: z.string(),
  logoUrl: z.string().nullable(),
  client: refSchema.nullable(),
  archivedAt: timestampSchema.nullable(),
  members: z.array(refSchema),
  /** Usuarios `client` invitados a seguir el avance. */
  viewers: z.array(refSchema),
  /** Cantidad de tareas por estado. */
  taskCounts: z.record(z.string(), z.number()),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const projectListResponseSchema = z.object({ projects: z.array(projectSchema) });
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;

export const projectResponseSchema = z.object({ project: projectSchema });
export type ProjectResponse = z.infer<typeof projectResponseSchema>;
