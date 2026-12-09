import { Box, LinearProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { usePasswordStrength } from './usePasswordStrength';

const LABELS = ['Muy débil', 'Débil', 'Aceptable', 'Fuerte', 'Muy fuerte'] as const;

/** Barra de fortaleza (zxcvbn) y el primer problema a corregir. */
export function PasswordStrengthMeter({
  password,
  userInputs = [],
}: {
  password: string;
  userInputs?: string[];
}) {
  const theme = useTheme();
  const strength = usePasswordStrength(password, userInputs);
  if (!strength) return null;

  const colors = [
    theme.palette.error.main,
    theme.palette.error.main,
    theme.palette.warning.main,
    theme.palette.success.main,
    theme.palette.success.main,
  ];
  const color = strength.ok
    ? theme.palette.success.main
    : (colors[strength.score] ?? theme.palette.error.main);

  return (
    <Box aria-live="polite">
      <LinearProgress
        variant="determinate"
        value={((strength.score + 1) / 5) * 100}
        aria-label="Fortaleza de la contraseña"
        sx={{
          height: 6,
          borderRadius: 3,
          bgcolor: theme.palette.app.surfaceSoft,
          '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 3 },
        }}
      />
      <Typography sx={{ mt: 0.6, fontSize: '0.78rem', fontWeight: 500, color }}>
        {LABELS[strength.score] ?? ''}
        {!strength.ok && strength.problems[0] ? ` · ${strength.problems[0]}` : ''}
      </Typography>
    </Box>
  );
}
