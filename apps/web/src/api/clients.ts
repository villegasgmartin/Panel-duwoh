import {
  clientListResponseSchema,
  clientResponseSchema,
  type AnyClient,
  type CreateClientRequest,
  type ListClientsQuery,
  type UpdateClientRequest,
} from '@duwoh/shared';
import { api } from './client';
import { toQuery } from './query';

export async function listClients(query: ListClientsQuery = {}): Promise<AnyClient[]> {
  const { clients } = await api.request(`/clients${toQuery(query)}`, {
    schema: clientListResponseSchema,
  });
  return clients;
}

export async function getClient(id: string): Promise<AnyClient> {
  const { client } = await api.request(`/clients/${id}`, { schema: clientResponseSchema });
  return client;
}

export async function createClient(body: CreateClientRequest): Promise<AnyClient> {
  const { client } = await api.request('/clients', {
    method: 'POST',
    body,
    schema: clientResponseSchema,
  });
  return client;
}

export async function updateClient(id: string, body: UpdateClientRequest): Promise<AnyClient> {
  const { client } = await api.request(`/clients/${id}`, {
    method: 'PATCH',
    body,
    schema: clientResponseSchema,
  });
  return client;
}
