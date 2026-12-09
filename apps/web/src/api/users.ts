import {
  teamResponseSchema,
  userListResponseSchema,
  userResponseSchema,
  type AdminUser,
  type CreateUserRequest,
  type Ref,
  type UpdateUserRequest,
} from '@duwoh/shared';
import { api } from './client';

export async function listUsers(): Promise<AdminUser[]> {
  const { users } = await api.request('/users', { schema: userListResponseSchema });
  return users;
}

export async function inviteUser(body: CreateUserRequest): Promise<AdminUser> {
  const { user } = await api.request('/users', {
    method: 'POST',
    body,
    schema: userResponseSchema,
  });
  return user;
}

export function resendInvitation(id: string): Promise<void> {
  return api.request(`/users/${id}/invitation`, { method: 'POST' });
}

export async function updateUser(id: string, body: UpdateUserRequest): Promise<AdminUser> {
  const { user } = await api.request(`/users/${id}`, {
    method: 'PATCH',
    body,
    schema: userResponseSchema,
  });
  return user;
}

export async function setUserProjects(id: string, projectIds: string[]): Promise<AdminUser> {
  const { user } = await api.request(`/users/${id}/projects`, {
    method: 'PUT',
    body: { projectIds },
    schema: userResponseSchema,
  });
  return user;
}

/** Admins y members con la invitación aceptada (responsables de tareas). */
export async function listTeam(): Promise<Ref[]> {
  const { team } = await api.request('/team', { schema: teamResponseSchema });
  return team;
}
