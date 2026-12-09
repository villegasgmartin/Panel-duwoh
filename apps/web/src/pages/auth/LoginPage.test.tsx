import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../api/client';
import type { SessionValue } from '../../session/useSession';
import { fakeSession, renderWithProviders, userWith } from '../../test/render';
import LoginPage from './LoginPage';

const setup = (session = fakeSession()) => {
  renderWithProviders(<LoginPage />, { route: '/login', session });
  return userEvent.setup();
};

describe('login', () => {
  it('valida el email antes de llamar a la API', async () => {
    const session = fakeSession();
    const user = setup(session);
    await user.type(screen.getByLabelText('Email'), 'no-es-email');
    await user.type(screen.getByLabelText('Contraseña'), 'algo');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(session.login).not.toHaveBeenCalled();
  });

  it('muestra el error de la API', async () => {
    const login = vi
      .fn<SessionValue['login']>()
      .mockRejectedValue(
        new ApiRequestError('INVALID_CREDENTIALS', 'Email o contraseña incorrectos.', 401),
      );
    const user = setup(fakeSession({ login }));
    await user.type(screen.getByLabelText('Email'), 'ana@duwoh.test');
    await user.type(screen.getByLabelText('Contraseña'), 'mala-contraseña');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Email o contraseña incorrectos.')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({ email: 'ana@duwoh.test', password: 'mala-contraseña' });
  });

  it('con login correcto va al inicio de su rol y recuerda el email', async () => {
    const login = vi.fn<SessionValue['login']>().mockResolvedValue(userWith('client'));
    const user = setup(fakeSession({ login }));
    await user.type(screen.getByLabelText('Email'), 'cliente@duwoh.test');
    await user.type(screen.getByLabelText('Contraseña'), 'una contraseña larga');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/avance'));
    expect(localStorage.getItem('duwoh_remember_email')).toBe('cliente@duwoh.test');
  });

  it('avisa si la sesión venció', () => {
    setup(fakeSession({ expired: true }));
    expect(screen.getByText(/Tu sesión venció/)).toBeInTheDocument();
  });
});
