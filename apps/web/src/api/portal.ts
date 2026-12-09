import {
  portalProjectDetailResponseSchema,
  portalProjectListResponseSchema,
  type PortalProject,
  type PortalProjectDetailResponse,
} from '@duwoh/shared';
import { api } from './client';

export async function listPortalProjects(): Promise<PortalProject[]> {
  const { projects } = await api.request('/portal/projects', {
    schema: portalProjectListResponseSchema,
  });
  return projects;
}

export function getPortalProject(id: string): Promise<PortalProjectDetailResponse> {
  return api.request(`/portal/projects/${id}`, { schema: portalProjectDetailResponseSchema });
}
