import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { forgotPasswordRequestSchema } from '@duwoh/shared';
import { Button, Link, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { forgotPassword } from '../../api/auth';
import { ApiRequestError } from '../../api/client';
import { Stack } from '../../shared/ui/Stack';
import { readStorage } from '../../shared/utils/storage';
import { AuthLayout } from './AuthLayout';
import { AUTH, authFieldSx, authLinkSx, authSubmitSx } from './authStyles';

export function BackToLogin() {
  return (
    <Stack direction="row" justifyContent="center" sx={{ mt: 2.5 }}>
      <Link
        component={RouterLink}
        to="/login"
        sx={{
          ...authLinkSx,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.6,
          fontSize: '0.9rem',
        }}
      >
        <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
        Volver al login
      </Link>
    </Stack>
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState(() => readStorage('duwoh_remember_email') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = forgotPasswordRequestSchema.safeParse({ email: email.trim() });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Revisá el email.');
    setLoading(true);
    setError(null);
    try {
      await forgotPassword(parsed.data.email);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'No se pudo enviar el enlace. Probá de nuevo.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout
        title="Revisá tu email"
        alert={{
          severity: 'success',
          message:
            'Si el email tiene una cuenta, te mandamos un enlace para elegir una contraseña nueva.',
        }}
      >
        <Typography sx={{ mt: 2, color: AUTH.soft, fontSize: '0.92rem', lineHeight: 1.6 }}>
          El enlace vence en 15 minutos y sirve una sola vez. Si no llega, mirá en spam.
        </Typography>
        <BackToLogin />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Recuperar contraseña"
      subtitle="Te mandamos un enlace para elegir una nueva."
      alert={error ? { severity: 'error', message: error } : null}
      onSubmit={(event) => void submit(event)}
    >
      <TextField
        label="Email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
        autoFocus
        disabled={loading}
        fullWidth
        sx={{ ...authFieldSx, mt: 3 }}
      />
      <Button
        type="submit"
        fullWidth
        disabled={loading}
        className="auth-shine"
        sx={{ ...authSubmitSx, mt: 2.5 }}
      >
        {loading ? 'Enviando…' : 'Enviar enlace'}
      </Button>
      <BackToLogin />
    </AuthLayout>
  );
}
