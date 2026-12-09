import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { loginRequestSchema } from '@duwoh/shared';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Link,
  TextField,
} from '@mui/material';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useLocation, useNavigate, type Location } from 'react-router-dom';
import { ApiRequestError } from '../../api/client';
import { homeFor } from '../../app/sections';
import { useSession } from '../../session/useSession';
import { PasswordField } from '../../shared/password/PasswordField';
import { Stack } from '../../shared/ui/Stack';
import { readStorage, writeStorage } from '../../shared/utils/storage';
import { AuthLayout } from './AuthLayout';
import { AUTH, authFieldSx, authLinkSx, authSubmitSx, vClamp } from './authStyles';

const REMEMBER_KEY = 'duwoh_remember_email';

/** A dónde quería ir antes de que le pidiéramos iniciar sesión. */
function redirectTarget(state: unknown): string | null {
  const from = (state as { from?: Location } | null)?.from;
  if (!from || from.pathname === '/login') return null;
  return `${from.pathname}${from.search}${from.hash}`;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, expired } = useSession();

  const [email, setEmail] = useState(() => readStorage(REMEMBER_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = loginRequestSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisá el email y la contraseña.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await login(parsed.data);
      writeStorage(REMEMBER_KEY, remember ? parsed.data.email : null);
      navigate(redirectTarget(location.state) ?? homeFor(user.role), { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'No se pudo iniciar sesión. Probá de nuevo.',
      );
      setLoading(false);
    }
  };

  const alert = error
    ? ({ severity: 'error', message: error } as const)
    : expired
      ? ({
          severity: 'info',
          message: 'Tu sesión venció. Iniciá sesión de nuevo para seguir.',
        } as const)
      : null;

  return (
    <AuthLayout
      title="Bienvenido de nuevo"
      subtitle="Ingresá con tu cuenta para continuar."
      alert={alert}
      onSubmit={(event) => void submit(event)}
    >
      <Stack sx={{ mt: vClamp(18, 3.8, 26), gap: vClamp(14, 2.6, 18) }}>
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          autoFocus={!email}
          disabled={loading}
          fullWidth
          sx={authFieldSx}
        />
        <PasswordField
          label="Contraseña"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          autoFocus={Boolean(email)}
          disabled={loading}
          fullWidth
          sx={authFieldSx}
        />
      </Stack>

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        sx={{ mt: 1.2, gap: 1 }}
      >
        <FormControlLabel
          control={
            <Checkbox
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              disabled={loading}
              size="small"
            />
          }
          label="Recordar mi email"
          sx={{
            ml: -0.6,
            '& .MuiFormControlLabel-label': { color: AUTH.soft, fontSize: '0.88rem' },
          }}
        />
        <Link component={RouterLink} to="/recuperar" sx={{ ...authLinkSx, fontSize: '0.86rem' }}>
          ¿Olvidaste tu contraseña?
        </Link>
      </Stack>

      <Button
        type="submit"
        fullWidth
        disabled={loading}
        className="auth-shine"
        endIcon={loading ? null : <ArrowForwardRoundedIcon />}
        sx={{ ...authSubmitSx, mt: vClamp(12, 2.4, 20) }}
      >
        {loading ? (
          <Stack direction="row" alignItems="center" spacing={1.2}>
            <CircularProgress size={18} thickness={5} sx={{ color: AUTH.onMint }} />
            <Box component="span">Ingresando…</Box>
          </Stack>
        ) : (
          'Ingresar'
        )}
      </Button>
    </AuthLayout>
  );
}
