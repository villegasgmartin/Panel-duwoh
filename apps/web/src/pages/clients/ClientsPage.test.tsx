import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyClient, ListClientsQuery } from '@duwoh/shared';
import { ApiRequestError } from '../../api/client';
import { adminUser, fullClient, limitedClient } from '../../test/fixtures';
import { fakeSession, renderWithProviders, userWith } from '../../test/render';
import ClientDetailPage from './ClientDetailPage';
import ClientsPage from './ClientsPage';

const api = vi.hoisted(() => ({
  clients: [] as AnyClient[],
  queries: [] as ListClientsQuery[],
  saveError: null as Error | null,
}));
vi.mock('../../api/clients', () => ({
  listClients: (query: ListClientsQuery) => {
    api.queries.push(query);
    return Promise.resolve(api.clients);
  },
  getClient: () => Promise.resolve(api.clients[0]),
  createClient: () =>
    api.saveError ? Promise.reject(api.saveError) : Promise.resolve(api.clients[0]),
  updateClient: () =>
    api.saveError ? Promise.reject(api.saveError) : Promise.resolve(api.clients[0]),
}));
vi.mock('../../api/users', () => ({
  listUsers: () => Promise.resolve([adminUser({ name: 'Martin', role: 'admin' })]),
}));

const member = fakeSession({ user: userWith('member') });
const admin = fakeSession({ user: userWith('admin') });

describe('sección Clientes', () => {
  beforeEach(() => {
    api.clients = [];
    api.queries = [];
    api.saveError = null;
  });

  it('un member no ve los filtros de admin ni datos privados', async () => {
    api.clients = [limitedClient({ name: 'Sol' })];
    renderWithProviders(<ClientsPage />, { route: '/clientes?status=baja', session: member });
    expect(await screen.findByText('Sol')).toBeInTheDocument();
    expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nuevo cliente' })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Pago|Sin pago/ })).not.toBeInTheDocument();
    // El filtro de la URL no se manda: la API le respondería 403.
    expect(api.queries.every((query) => !('status' in query))).toBe(true);
  });

  it('un admin filtra por estado desde la URL', async () => {
    api.clients = [fullClient({ name: 'Sol' })];
    renderWithProviders(<ClientsPage />, { route: '/clientes?status=pausado', session: admin });
    expect(await screen.findByText('Sol')).toBeInTheDocument();
    expect(api.queries.at(-1)).toEqual({ status: 'pausado' });
    expect(screen.getByText('1 dic 2026')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Pago al día' })).toBeInTheDocument();
  });

  it('la ficha limitada no muestra los datos de contacto', async () => {
    api.clients = [limitedClient({ name: 'Sol' })];
    renderWithProviders(
      <Routes>
        <Route path="/clientes/:id" element={<ClientDetailPage />} />
      </Routes>,
      { route: '/clientes/abc', session: member },
    );
    expect(await screen.findByRole('heading', { name: 'Sol' })).toBeInTheDocument();
    expect(screen.getByText('panaderiasol.com.ar')).toBeInTheDocument();
    expect(screen.queryByText('Contacto')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('DOMAIN_TAKEN marca el dominio repetido en el formulario', async () => {
    api.clients = [fullClient({ name: 'Sol' })];
    api.saveError = new ApiRequestError(
      'DOMAIN_TAKEN',
      'El dominio panaderiasol.com.ar ya es de otro cliente.',
      409,
    );
    renderWithProviders(
      <Routes>
        <Route path="/clientes/:id" element={<ClientDetailPage />} />
      </Routes>,
      { route: '/clientes/abc', session: admin },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(within(dialog).getByText('Este dominio ya es de otro cliente.')).toBeInTheDocument(),
    );
    expect(within(dialog).getByLabelText('Dominio 1')).toHaveAttribute('aria-invalid', 'true');
  });
});
