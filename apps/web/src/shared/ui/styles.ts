import { alpha, keyframes, type Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';

/** Curva única para todo el movimiento del panel. */
export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const fadeInUp = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;

export const softFadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const reducedMotion = {
  '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 1 },
};

export const getFadeInSx = (delay = 0): SystemStyleObject<Theme> => ({
  opacity: 0,
  animation: `${fadeInUp} 360ms ${EASE} forwards`,
  animationDelay: `${delay}ms`,
  ...reducedMotion,
});

export const getSoftFadeSx = (delay = 0): SystemStyleObject<Theme> => ({
  opacity: 0,
  animation: `${softFadeIn} 300ms ${EASE} forwards`,
  animationDelay: `${delay}ms`,
  ...reducedMotion,
});

export const isDark = (theme: Theme) => theme.palette.mode === 'dark';

/**
 * Tarjeta: superficie con borde fino. En oscuro la profundidad sale del escalón de superficie;
 * en claro, una sombra neutra mínima. `radius` se mantiene por compatibilidad: todas usan 14px.
 */
export const getCardStyles = (theme: Theme, _radius?: string): SystemStyleObject<Theme> => ({
  borderRadius: '14px',
  border: `1px solid ${theme.palette.app.borderSoft}`,
  backgroundColor: theme.palette.app.surface,
  backgroundImage: 'none',
  boxShadow: isDark(theme) ? 'none' : '0 1px 2px rgba(0, 0, 0, 0.04)',
});

export const getSoftBackground = (theme: Theme) =>
  isDark(theme) ? alpha('#FFFFFF', 0.03) : alpha('#18161C', 0.02);

export const softTint = (theme: Theme, color: string, light = 0.1, dark = 0.16) =>
  alpha(color, isDark(theme) ? dark : light);

export const getDialogPaperSx = (theme: Theme): SystemStyleObject<Theme> => ({
  borderRadius: '16px',
  backgroundColor: theme.palette.app.surface,
  backgroundImage: 'none',
  border: `1px solid ${theme.palette.app.borderSoft}`,
  boxShadow: isDark(theme) ? '0 24px 64px rgba(0,0,0,0.5)' : '0 16px 48px rgba(0,0,0,0.12)',
});

export const getMenuPaperSx = (theme: Theme): SystemStyleObject<Theme> => ({
  mt: 0.5,
  maxHeight: 340,
  borderRadius: '12px',
  backgroundImage: 'none',
  backgroundColor: theme.palette.app.surface,
  border: `1px solid ${theme.palette.app.borderSoft}`,
  boxShadow: isDark(theme) ? '0 12px 32px rgba(0,0,0,0.45)' : '0 8px 24px rgba(0,0,0,0.08)',
  '& .MuiList-root': { p: 0.5 },
  '& .MuiMenuItem-root': { borderRadius: '8px', minHeight: 36, fontSize: '0.875rem' },
});

export const getMenuProps = (theme: Theme) => ({
  slotProps: { paper: { sx: getMenuPaperSx(theme) } },
});

export const roundedFieldSx = (radius = '10px'): SystemStyleObject<Theme> => ({
  '& .MuiOutlinedInput-root': { borderRadius: radius },
});
