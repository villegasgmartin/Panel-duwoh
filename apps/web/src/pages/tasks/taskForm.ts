import {
  createTaskRequestSchema,
  updateTaskRequestSchema,
  type ChecklistItem,
  type CreateTaskRequest,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type UpdateTaskRequest,
} from '@duwoh/shared';
import type { z } from 'zod';

export interface TaskFormState {
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority | '';
  dueDate: string;
  assigneeId: string;
  checklist: ChecklistItem[];
  visibleToClient: boolean;
}

export const emptyTaskForm = (status: TaskStatus, projectId: string): TaskFormState => ({
  projectId,
  title: '',
  description: '',
  status,
  priority: '',
  dueDate: '',
  assigneeId: '',
  checklist: [],
  visibleToClient: false,
});

export const taskToForm = (task: Task): TaskFormState => ({
  projectId: task.project.id,
  title: task.title,
  description: task.description ?? '',
  status: task.status,
  priority: task.priority ?? '',
  dueDate: task.dueDate ?? '',
  assigneeId: task.assignee?.id ?? '',
  checklist: task.checklist,
  visibleToClient: task.visibleToClient,
});

const FIELD_LABELS: Record<string, string> = {
  title: 'Título',
  description: 'Descripción',
  dueDate: 'Vencimiento',
  checklist: 'Checklist',
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const orNull = (value: string) => (value === '' ? null : value);

/** Los ítems sin texto no se guardan. */
const cleanChecklist = (items: ChecklistItem[]) =>
  items.map((item) => ({ ...item, text: item.text.trim() })).filter((item) => item.text !== '');

function toBody(form: TaskFormState, withVisibility: boolean) {
  return {
    title: form.title,
    description: form.description,
    status: form.status,
    priority: orNull(form.priority),
    dueDate: orNull(form.dueDate),
    assigneeId: orNull(form.assigneeId),
    checklist: cleanChecklist(form.checklist),
    ...(withVisibility && { visibleToClient: form.visibleToClient }),
  };
}

function parse<T>(schema: z.ZodType<T>, body: unknown): Result<T> {
  const parsed = schema.safeParse(body);
  if (parsed.success) return { ok: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const label = issue ? FIELD_LABELS[String(issue.path[0])] : undefined;
  return {
    ok: false,
    error: issue ? (label ? `${label}: ${issue.message}` : issue.message) : 'Revisá los datos.',
  };
}

/** `withVisibility`: solo admin o miembro del proyecto pueden tocar "Visible para el cliente". */
export function formToCreate(
  form: TaskFormState,
  withVisibility: boolean,
): Result<CreateTaskRequest> {
  return parse(createTaskRequestSchema, toBody(form, withVisibility));
}

/** Solo lo que cambió (el checklist se compara entero). */
export function formToUpdate(
  form: TaskFormState,
  initial: TaskFormState,
  withVisibility: boolean,
): Result<UpdateTaskRequest> {
  const body: Record<string, unknown> = toBody(form, withVisibility);
  const before: Record<string, unknown> = toBody(initial, withVisibility);
  const changes = Object.fromEntries(
    Object.entries(body).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key]),
    ),
  );
  return parse(updateTaskRequestSchema, changes);
}
