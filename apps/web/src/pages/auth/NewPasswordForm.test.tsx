import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { NewPasswordForm } from './NewPasswordForm';

function setup() {
  const onSave = vi.fn<(password: string) => Promise<void>>().mockResolvedValue(undefined);
  renderWithProviders(
    <NewPasswordForm
      title="Elegí una contraseña"
      subtitle=""
      submitLabel="Guardar"
      successTitle="Listo"
      successText="Guardada."
      onSave={onSave}
    />,
    { route: '/restablecer/tok' },
  );
  return { onSave, user: userEvent.setup() };
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
  confirmation = password,
) {
  await user.type(screen.getByLabelText('Contraseña nueva'), password);
  await user.type(screen.getByLabelText('Repetí la contraseña'), confirmation);
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
}

describe('elegir contraseña (restablecer / invitación)', () => {
  it('rechaza menos de 12 caracteres', async () => {
    const { user, onSave } = setup();
    await fill(user, 'corta123');
    expect(await screen.findByRole('alert')).toHaveTextContent(/al menos 12 caracteres/);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('rechaza contraseñas débiles aunque sean largas', async () => {
    const { user, onSave } = setup();
    await fill(user, 'password1234');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('rechaza si no coinciden', async () => {
    const { user, onSave } = setup();
    await fill(user, 'caballo bateria grapa correcta', 'caballo bateria grapa distinta');
    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('con una contraseña fuerte la guarda y muestra el éxito', async () => {
    const { user, onSave } = setup();
    await fill(user, 'caballo bateria grapa correcta');
    expect(await screen.findByText('Guardada.')).toBeInTheDocument();
    expect(onSave).toHaveBeenCalledWith('caballo bateria grapa correcta');
  });
});
