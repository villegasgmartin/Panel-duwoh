import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminUser, CreateUserRequest } from '@duwoh/shared';
import { adminUser } from '../../test/fixtures';
import { fakeSession, renderWithProviders } from '../../test/render';
import UsersPage from './UsersPage';

const api = vi.hoisted(() => ({
  users: [] as AdminUser[],
  invited: [] as CreateUserRequest[],
}));
vi.mock('../../api/users', () => ({
  listUsers: () => Promise.resolve(api.users),
  inviteUser: (body: CreateUserRequest) => {
    api.invited.push(body);
    return Promise.resolve({
      ...api.users[0],
      id: '00000000-0000-4000-8000-0000000000ff',
      ...body,
      invitationPending: true,
    });
  },
  resendInvitation: () => Promise.resolve(),
  updateUser: () => Promise.resolve(api.users[0]),
  setUserProjects: () => Promise.resolve(api.users[0]),
}));
vi.mock('../../api/projects', () => ({ listProjects: () => Promise.resolve([]) }));

const me = adminUser({ name: 'Ana Admin', email: 'ana@duwoh.test', role: 'admin' });
const mario = adminUser({ name: 'Mario Equipo', email: 'mario@duwoh.test' });
const clara = adminUser({ name: 'Clara Cliente', email: 'clara@cliente.test', role: 'client' });

function setup(route = '/usuarios') {
  renderWithProviders(<UsersPage />, {
    route,
    session: fakeSession({ user: { id: me.id, email: me.email, name: me.name, role: 'admin' } }),
  });
  return userEvent.setup();
}

const card = (name: string) => screen.getByText(name).closest('li') as HTMLElement;

describe('sección Usuarios', () => {
  beforeEach(() => {
    api.users = [me, mario, clara];
    api.invited = [];
  });

  it('invita con nombre, email y rol', async () => {
    const user = setup();
    await user.click(await screen.findByRole('button', { name: 'Invitar usuario' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Nombre'), 'Brenda SEO');
    await user.type(within(dialog).getByLabelText('Email'), 'Brenda@Duwoh.test');
    await user.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }));
    await waitFor(() =>
      expect(api.invited).toEqual([
        { name: 'Brenda SEO', email: 'brenda@duwoh.test', role: 'member' },
      ]),
    );
    expect(await screen.findByText('Brenda SEO')).toBeInTheDocument();
  });

  it('en la fila propia no se puede cambiar el rol ni desactivarse', async () => {
    const user = setup();
    await screen.findByText('Ana Admin');
    await user.click(within(card('Ana Admin')).getByRole('button', { name: 'Editar' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('No podés cambiar tu propio rol.')).toBeInTheDocument();
    expect(within(dialog).getByRole('switch')).toBeDisabled();
  });

  it('a un client no se le ofrecen roles del equipo', async () => {
    const user = setup();
    await screen.findByText('Clara Cliente');
    await user.click(within(card('Clara Cliente')).getByRole('button', { name: 'Editar' }));
    expect(screen.getByText(/Un cliente no puede pasar al equipo/)).toBeInTheDocument();
  });

  it('los filtros salen de la URL', async () => {
    setup('/usuarios?role=client');
    expect(await screen.findByText('Clara Cliente')).toBeInTheDocument();
    expect(screen.queryByText('Mario Equipo')).not.toBeInTheDocument();
  });

  it('buscar actualiza la URL', async () => {
    const user = setup();
    await screen.findByText('Mario Equipo');
    await user.type(screen.getByLabelText('Buscar por nombre o email'), 'mario');
    expect(screen.getByTestId('location')).toHaveTextContent('/usuarios?q=mario');
    expect(screen.queryByText('Clara Cliente')).not.toBeInTheDocument();
  });
});
