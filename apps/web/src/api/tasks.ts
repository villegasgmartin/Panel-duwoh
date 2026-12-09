import {
  taskListResponseSchema,
  taskResponseSchema,
  type CreateTaskRequest,
  type ListTasksQuery,
  type ReorderTasksRequest,
  type Task,
  type UpdateTaskRequest,
} from '@duwoh/shared';
import { api } from './client';
import { toQuery } from './query';

export async function listTasks(
  query: Partial<Record<keyof ListTasksQuery, string>> = {},
): Promise<Task[]> {
  const { tasks } = await api.request(`/tasks${toQuery(query)}`, {
    schema: taskListResponseSchema,
  });
  return tasks;
}

export async function listProjectTasks(projectId: string): Promise<Task[]> {
  const { tasks } = await api.request(`/projects/${projectId}/tasks`, {
    schema: taskListResponseSchema,
  });
  return tasks;
}

export async function createTask(projectId: string, body: CreateTaskRequest): Promise<Task> {
  const { task } = await api.request(`/projects/${projectId}/tasks`, {
    method: 'POST',
    body,
    schema: taskResponseSchema,
  });
  return task;
}

export async function updateTask(id: string, body: UpdateTaskRequest): Promise<Task> {
  const { task } = await api.request(`/tasks/${id}`, {
    method: 'PATCH',
    body,
    schema: taskResponseSchema,
  });
  return task;
}

export function reorderTasks(items: ReorderTasksRequest['items']): Promise<void> {
  return api.request('/tasks/order', { method: 'PATCH', body: { items } });
}

export function deleteTask(id: string): Promise<void> {
  return api.request(`/tasks/${id}`, { method: 'DELETE' });
}
