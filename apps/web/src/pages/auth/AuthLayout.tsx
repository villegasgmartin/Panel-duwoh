import './AuthLayout.css';
import { Alert, Box, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMemo, type FormEvent, type ReactNode } from 'react';
import logoFull from '../../assets/brand/logo-full-dark.svg';
import { getAppTheme } from '../../theme/theme';
import { AUTH, rise, vClamp } from './authStyles';
import { BrandPanel } from './BrandPanel';

interface AuthLayoutProps {
  title: string;
  subtitle?: ReactNode;
  /** Error (rojo) o aviso (otro color) arriba del formulario. */
  alert?: { severity: 'error' | 'info' | 'success' | 'warning'; message: string } | null;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}

const YEAR = new Date().getFullYear();

/** Marco de login, recupero e invitación. Siempre en tema oscuro, sin importar la preferencia. */
export function AuthLayout({ title, subtitle, alert, onSubmit, children }: AuthLayoutProps) {
  const theme = useMemo(() => getAppTheme('dark'), []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box className="auth-bg" aria-hidden>
        <span className="auth-orb auth-orb--violet" />
        <span className="auth-orb auth-orb--mint" />
        <span className="auth-orb auth-orb--deep" />
      </Box>

      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          px: { xs: 2, sm: 3, md: 5 },
          py: { xs: 3, md: vClamp(16, 4, 40) },
          color: AUTH.text,
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: 1160,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.1fr 0.9fr' },
            gap: { xs: 3, md: 7 },
            alignItems: 'center',
          }}
        >
          <BrandPanel />

          <Box
            {...rise(120)}
            sx={{ width: '100%', maxWidth: 460, justifySelf: { xs: 'center', md: 'end' } }}
          >
            <Box
              sx={{
                borderRadius: '28px',
                p: '1px',
                background: `linear-gradient(160deg, ${alpha(AUTH.mint, 0.4)}, ${AUTH.line} 35%, ${alpha('#7B4FB0', 0.45)})`,
                boxShadow: '0 30px 80px rgba(8, 3, 14, 0.6)',
              }}
            >
              <Box
                component={onSubmit ? 'form' : 'div'}
                {...(onSubmit ? { onSubmit, noValidate: true } : {})}
                sx={{
                  borderRadius: '27px',
                  px: { xs: 3, sm: 4.5 },
                  py: { xs: 3, sm: vClamp(24, 4.6, 36) },
                  background: `linear-gradient(180deg, rgba(30, 18, 44, 0.86), ${AUTH.glass})`,
                  backdropFilter: 'blur(22px)',
                }}
              >
                <Box
                  component="img"
                  src={logoFull}
                  alt="Duwoh"
                  sx={{ display: { xs: 'block', md: 'none' }, width: 150, mb: 3 }}
                />

                <Typography
                  component="h1"
                  sx={{
                    fontWeight: 900,
                    fontSize: { xs: '1.6rem', sm: 'clamp(1.5rem, 3.6vh, 1.85rem)' },
                    letterSpacing: '-0.8px',
                    lineHeight: 1.15,
                  }}
                >
                  {title}
                </Typography>
                {subtitle && (
                  <Typography sx={{ mt: 0.8, color: AUTH.muted, fontSize: '0.95rem' }}>
                    {subtitle}
                  </Typography>
                )}

                {alert && (
                  <Alert
                    severity={alert.severity}
                    variant="outlined"
                    sx={{ mt: 2.5, borderRadius: '14px', fontWeight: 600 }}
                  >
                    {alert.message}
                  </Alert>
                )}

                {children}
              </Box>
            </Box>

            <Typography
              {...rise(380)}
              sx={{ mt: 2.5, textAlign: 'center', color: AUTH.muted, fontSize: '0.78rem' }}
            >
              © {YEAR} Duwoh
            </Typography>
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
