import { z } from 'zod';
import {
  isoDateSchema,
  optionalText,
  queryBooleanSchema,
  refSchema,
  requiredText,
  searchQuerySchema,
  timestampSchema,
} from './common.js';

/** Columnas del tablero, en el orden de CodeDesk. */
export const TASK_STATUSES = ['en_progreso', 'pendiente', 'pausada', 'completada'] as const;
export const taskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  en_progreso: 'En progreso',
  pendiente: 'Pendiente',
  pausada: 'Pausada',
  completada: 'Completada',
};

export const TASK_PRIORITIES = ['alta', 'media', 'baja'] as const;
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);
export type TaskPriority = z.infer<typeof taskPrioritySchema>;
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export const CHECKLIST_MAX_ITEMS = 100;

export const checklistItemSchema = z.object({
  /** Lo genera el front. */
  id: z.string().min(1).max(50),
  text: requiredText(500),
  done: z.boolean(),
});
export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const checklistSchema = z
  .array(checklistItemSchema)
  .max(CHECKLIST_MAX_ITEMS, `Hasta ${CHECKLIST_MAX_ITEMS} ítems.`)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    'Hay ítems con el mismo id.',
  );

const taskFields = {
  title: requiredText(200),
  description: optionalText(5000).optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.nullable().optional(),
  dueDate: isoDateSchema.nullable().optional(),
  checklist: checklistSchema.optional(),
  /** Cualquier usuario activo del equipo (`GET /team`), sea o no miembro del proyecto. */
  assigneeId: z.uuid().nullable().optional(),
  /** Si el cliente la ve en el avance del proyecto. */
  visibleToClient: z.boolean().optional(),
};

export const createTaskRequestSchema = z.object(taskFields);
export type CreateTaskRequest = z.infer<typeof createTaskRequestSchema>;

/** El checklist, si llega, reemplaza al anterior. Si cambia el estado, la tarea va arriba de su columna nueva. */
export const updateTaskRequestSchema = z.object({
  ...taskFields,
  title: taskFields.title.optional(),
});
export type UpdateTaskRequest = z.infer<typeof updateTaskRequestSchema>;

export const reorderTasksRequestSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.uuid(),
        status: taskStatusSchema,
        position: z.number().finite(),
      }),
    )
    .min(1)
    .max(500)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      'Hay tareas repetidas.',
    ),
});
export type ReorderTasksRequest = z.infer<typeof reorderTasksRequestSchema>;

export const listTasksQuerySchema = z.object({
  projectId: z.uuid().optional(),
  status: taskStatusSchema.optional(),
  assigneeId: z.uuid().optional(),
  /** Solo las asignadas al usuario de la sesión. */
  mine: queryBooleanSchema.optional(),
  q: searchQuerySchema.optional(),
});
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;

export const taskSchema = z.object({
  id: z.uuid(),
  project: z.object({ id: z.uuid(), name: z.string(), color: z.string() }),
  title: z.string(),
  description: z.string().nullable(),
  status: taskStatusSchema,
  priority: taskPrioritySchema.nullable(),
  dueDate: z.string().nullable(),
  /** Orden dentro de su proyecto y su columna (menor = más arriba). */
  position: z.number(),
  checklist: z.array(checklistItemSchema),
  visibleToClient: z.boolean(),
  assignee: refSchema.nullable(),
  createdBy: refSchema,
  /** Tiempo registrado entre todos, incluido el cronómetro que corre. */
  trackedSeconds: z.number(),
  commentCount: z.number(),
  attachmentCount: z.number(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Task = z.infer<typeof taskSchema>;

export const taskListResponseSchema = z.object({ tasks: z.array(taskSchema) });
export type TaskListResponse = z.infer<typeof taskListResponseSchema>;

export const taskResponseSchema = z.object({ task: taskSchema });
export type TaskResponse = z.infer<typeof taskResponseSchema>;
