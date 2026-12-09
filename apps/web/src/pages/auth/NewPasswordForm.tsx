import { Button, Typography } from '@mui/material';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiRequestError } from '../../api/client';
import { PasswordField } from '../../shared/password/PasswordField';
import { PasswordStrengthMeter } from '../../shared/password/PasswordStrengthMeter';
import { validateNewPassword } from '../../shared/password/usePasswordStrength';
import { Stack } from '../../shared/ui/Stack';
import { AuthLayout } from './AuthLayout';
import { AUTH, authFieldSx, authSubmitSx } from './authStyles';
import { BackToLogin } from './ForgotPasswordPage';

interface NewPasswordFormProps {
  title: string;
  subtitle: ReactNode;
  submitLabel: string;
  successTitle: string;
  successText: string;
  /** Manda la contraseña a la API. */
  onSave: (password: string) => Promise<void>;
}

/** Elegir contraseña: restablecer (link de recupero) o activar la cuenta (invitación). */
export function NewPasswordForm({
  title,
  subtitle,
  submitLabel,
  successTitle,
  successText,
  onSave,
}: NewPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const problem = await validateNewPassword(password, confirmation);
      if (problem) return setError(problem);
      await onSave(password);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'No se pudo guardar la contraseña. Probá de nuevo.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <AuthLayout title={successTitle} alert={{ severity: 'success', message: successText }}>
        <BackToLogin />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={title}
      subtitle={subtitle}
      alert={error ? { severity: 'error', message: error } : null}
      onSubmit={(event) => void submit(event)}
    >
      <Stack spacing={2} sx={{ mt: 3 }}>
        <PasswordField
          label="Contraseña nueva"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          autoFocus
          disabled={loading}
          fullWidth
          sx={authFieldSx}
        />
        <PasswordStrengthMeter password={password} />
        <PasswordField
          label="Repetí la contraseña"
          value={confirmation}
          onChange={setConfirmation}
          autoComplete="new-password"
          disabled={loading}
          fullWidth
          sx={authFieldSx}
        />
        <Typography sx={{ color: AUTH.muted, fontSize: '0.8rem', lineHeight: 1.5 }}>
          Mínimo 12 caracteres. Una frase de varias palabras es más fácil de recordar y más segura.
        </Typography>
      </Stack>
      <Button
        type="submit"
        fullWidth
        disabled={loading}
        className="auth-shine"
        sx={{ ...authSubmitSx, mt: 2.5 }}
      >
        {loading ? 'Guardando…' : submitLabel}
      </Button>
      <BackToLogin />
    </AuthLayout>
  );
}
