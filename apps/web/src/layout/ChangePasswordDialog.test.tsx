import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../api/client';
import { fakeSession, renderWithProviders, userWith } from '../test/render';
import { ChangePasswordDialog } from './ChangePasswordDialog';

// Función común (no vi.fn): Vitest marca como no manejada la promesa rechazada que devuelve un mock.
const api = vi.hoisted(() => ({
  calls: [] as unknown[],
  result: (): Promise<void> => Promise.resolve(),
}));
vi.mock('../api/auth', () => ({
  changePassword: (body: unknown) => {
    api.calls.push(body);
    return api.result();
  },
}));

function setup() {
  const onChanged = vi.fn<() => void>();
  const onClose = vi.fn<() => void>();
  renderWithProviders(<ChangePasswordDialog open onClose={onClose} onChanged={onChanged} />, {
    session: fakeSession({ user: userWith('member') }),
  });
  return { onChanged, onClose, user: userEvent.setup() };
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  current: string,
  next: string,
  confirmation = next,
) {
  await user.type(screen.getByLabelText('Contraseña actual'), current);
  await user.type(screen.getByLabelText('Contraseña nueva'), next);
  await user.type(screen.getByLabelText('Repetí la contraseña nueva'), confirmation);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

describe('cambiar contraseña', () => {
  beforeEach(() => {
    api.calls = [];
    api.result = () => Promise.resolve();
  });

  it('manda la actual y la nueva, y avisa al terminar', async () => {
    const { user, onChanged, onClose } = setup();
    await fill(user, 'la-actual-123', 'caballo bateria grapa correcta');
    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(api.calls).toEqual([
      { currentPassword: 'la-actual-123', newPassword: 'caballo bateria grapa correcta' },
    ]);
    expect(onClose).toHaveBeenCalled();
  });

  it('muestra el error de la API (contraseña actual incorrecta)', async () => {
    api.result = () =>
      Promise.reject(
        new ApiRequestError('INVALID_CREDENTIALS', 'La contraseña actual no coincide.', 400),
      );
    const { user, onChanged } = setup();
    await fill(user, 'equivocada', 'caballo bateria grapa correcta');
    expect(await screen.findByText('La contraseña actual no coincide.')).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('no llama a la API si la nueva no coincide', async () => {
    const { user } = setup();
    await fill(user, 'la-actual-123', 'caballo bateria grapa correcta', 'otra cosa distinta 99');
    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(api.calls).toEqual([]);
  });
});
