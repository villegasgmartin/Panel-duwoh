import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import { useState, type FormEvent } from 'react';
import { changePassword } from '../api/auth';
import { ApiRequestError } from '../api/client';
import { PasswordField } from '../shared/password/PasswordField';
import { PasswordStrengthMeter } from '../shared/password/PasswordStrengthMeter';
import { validateNewPassword } from '../shared/password/usePasswordStrength';
import { FormDialog } from '../shared/ui';
import { useSession } from '../session/useSession';

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** `PATCH /me/password`. La API cierra las otras sesiones; esta sigue abierta. */
export function ChangePasswordDialog({ open, onClose, onChanged }: ChangePasswordDialogProps) {
  const { user } = useSession();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const userInputs = user ? [user.email, user.name] : [];

  const close = () => {
    setCurrent('');
    setNext('');
    setConfirmation('');
    setError(null);
    onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!current) return setError('Ingresá tu contraseña actual.');
    setSaving(true);
    setError(null);
    try {
      const problem = await validateNewPassword(next, confirmation, userInputs);
      if (problem) return setError(problem);
      await changePassword({ currentPassword: current, newPassword: next });
      close();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onClose={close}
      onSubmit={(event) => void submit(event)}
      saving={saving}
      error={error}
      icon={<LockResetRoundedIcon />}
      title="Cambiar contraseña"
      subtitle="Se van a cerrar tus sesiones en otros dispositivos."
      submitLabel="Cambiar contraseña"
      maxWidth="xs"
    >
      <PasswordField
        label="Contraseña actual"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        fullWidth
        autoFocus
      />
      <PasswordField
        label="Contraseña nueva"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        helperText="Mínimo 12 caracteres. Mejor una frase que una palabra."
        fullWidth
      />
      <PasswordStrengthMeter password={next} userInputs={userInputs} />
      <PasswordField
        label="Repetí la contraseña nueva"
        value={confirmation}
        onChange={setConfirmation}
        autoComplete="new-password"
        fullWidth
      />
    </FormDialog>
  );
}
