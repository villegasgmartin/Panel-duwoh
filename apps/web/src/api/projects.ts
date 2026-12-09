import { projectListResponseSchema, type ListProjectsQuery, type Project } from '@duwoh/shared';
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
