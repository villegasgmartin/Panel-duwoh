import { z } from 'zod';
import { projectStatusSchema, projectTypeSchema } from './projects.js';
import { taskStatusSchema } from './tasks.js';

/*
 * Avance de un proyecto para el cliente. Solo resumen: nunca descripción, checklist, prioridad,
 * responsable ni nada interno del equipo. Se calcula sobre las tareas marcadas como visibles.
 */

/**
 * Porcentaje de avance, redondeado hacia abajo: 100 solo cuando están todas completas
 * (199 de 200 da 99, no 100). Sin tareas: 0.
 */
export function progressPercent(completed: number, total: number): number {
  return total === 0 ? 0 : Math.floor((completed / total) * 100);
}

export const portalProgressSchema = z.object({
  completed: z.number(),
  total: z.number(),
  /** 0 a 100, ver `progressPercent`. */
  percent: z.number(),
});
export type PortalProgress = z.infer<typeof portalProgressSchema>;

export const portalProjectSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: projectTypeSchema,
  status: projectStatusSchema,
  color: z.string(),
  logoUrl: z.string().nullable(),
  progress: portalProgressSchema,
  /** La fecha prevista más cercana entre las tareas visibles no completadas. */
  nextDueDate: z.string().nullable(),
});
export type PortalProject = z.infer<typeof portalProjectSchema>;

export const portalTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: taskStatusSchema,
  dueDate: z.string().nullable(),
});
export type PortalTask = z.infer<typeof portalTaskSchema>;

export const portalProjectListResponseSchema = z.object({
  projects: z.array(portalProjectSchema),
});
export type PortalProjectListResponse = z.infer<typeof portalProjectListResponseSchema>;

export const portalProjectDetailResponseSchema = z.object({
  project: portalProjectSchema,
  tasks: z.array(portalTaskSchema),
});
export type PortalProjectDetailResponse = z.infer<typeof portalProjectDetailResponseSchema>;
