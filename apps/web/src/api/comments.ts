import {
  activityResponseSchema,
  commentResponseSchema,
  type ActivityItem,
  type Comment,
} from '@duwoh/shared';
import { api } from './client';

/** Comentarios y eventos de la tarea, del más viejo al más nuevo. */
export async function listActivity(taskId: string): Promise<ActivityItem[]> {
  const { items } = await api.request(`/tasks/${taskId}/comments`, {
    schema: activityResponseSchema,
  });
  return items;
}

export async function createComment(taskId: string, body: string): Promise<Comment> {
  const { comment } = await api.request(`/tasks/${taskId}/comments`, {
    method: 'POST',
    body: { body },
    schema: commentResponseSchema,
  });
  return comment;
}

export async function updateComment(id: string, body: string): Promise<Comment> {
  const { comment } = await api.request(`/comments/${id}`, {
    method: 'PATCH',
    body: { body },
    schema: commentResponseSchema,
  });
  return comment;
}

export function deleteComment(id: string): Promise<void> {
  return api.request(`/comments/${id}`, { method: 'DELETE' });
}
