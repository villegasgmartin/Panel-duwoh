import {
  projectListResponseSchema,
  projectResponseSchema,
  type CreateProjectRequest,
  type ListProjectsQuery,
  type Project,
  type UpdateProjectRequest,
} from '@duwoh/shared';
import { api } from './client';
import { toQuery } from './query';

export async function listProjects(
  query: Partial<Record<keyof ListProjectsQuery, string>> = {},
): Promise<Project[]> {
  const { projects } = await api.request(`/projects${toQuery(query)}`, {
    schema: projectListResponseSchema,
  });
  return projects;
}

export async function getProject(id: string): Promise<Project> {
  const { project } = await api.request(`/projects/${id}`, { schema: projectResponseSchema });
  return project;
}

export async function createProject(body: CreateProjectRequest): Promise<Project> {
  const { project } = await api.request('/projects', {
    method: 'POST',
    body,
    schema: projectResponseSchema,
  });
  return project;
}

export async function updateProject(id: string, body: UpdateProjectRequest): Promise<Project> {
  const { project } = await api.request(`/projects/${id}`, {
    method: 'PATCH',
    body,
    schema: projectResponseSchema,
  });
  return project;
}

/** Equipo del proyecto (usuarios admin o member). */
export async function setProjectMembers(id: string, userIds: string[]): Promise<Project> {
  const { project } = await api.request(`/projects/${id}/members`, {
    method: 'PUT',
    body: { userIds },
    schema: projectResponseSchema,
  });
  return project;
}

/** Clientes invitados a seguir el avance (usuarios client). */
export async function setProjectViewers(id: string, userIds: string[]): Promise<Project> {
  const { project } = await api.request(`/projects/${id}/viewers`, {
    method: 'PUT',
    body: { userIds },
    schema: projectResponseSchema,
  });
  return project;
}
