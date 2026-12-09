import { alpha, keyframes, type Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';

export const fadeInUp = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
`;

export const softFadeIn = keyframes`
  from { opacity: 0; transform: scale(0.985); }
  to { opacity: 1; transform: scale(1); }
`;

const reducedMotion = {
  '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 1 },
};

export const getFadeInSx = (delay = 0): SystemStyleObject<Theme> => ({
  opacity: 0,
  animation: `${fadeInUp} 420ms ease forwards`,
  animationDelay: `${delay}ms`,
  ...reducedMotion,
});

export const getSoftFadeSx = (delay = 0): SystemStyleObject<Theme> => ({
  opacity: 0,
  animation: `${softFadeIn} 380ms ease forwards`,
  animationDelay: `${delay}ms`,
  ...reducedMotion,
});

export const isDark = (theme: Theme) => theme.palette.mode === 'dark';

/** Sombra base de las tarjetas: negra en oscuro, violeta muy suave en claro. */
const SHADOW_LIGHT = 'rgba(46, 25, 65, 0.06)';

export const getCardStyles = (theme: Theme, radius = '24px'): SystemStyleObject<Theme> => ({
  borderRadius: radius,
  border: `1px solid ${theme.palette.app.borderSoft}`,
  backgroundColor: theme.palette.app.surface,
  backgroundImage: 'none',
  boxShadow: isDark(theme) ? '0 18px 48px rgba(0, 0, 0, 0.22)' : `0 16px 42px ${SHADOW_LIGHT}`,
});

export const getSoftBackground = (theme: Theme) =>
  isDark(theme) ? alpha('#FFFFFF', 0.035) : alpha('#2E1941', 0.025);

export const softTint = (theme: Theme, color: string, light = 0.1, dark = 0.16) =>
  alpha(color, isDark(theme) ? dark : light);

export const getDialogPaperSx = (theme: Theme): SystemStyleObject<Theme> => ({
  borderRadius: '24px',
  backgroundColor: theme.palette.app.surface,
  backgroundImage: 'none',
  border: `1px solid ${theme.palette.app.borderSoft}`,
  boxShadow: isDark(theme) ? '0 28px 90px rgba(0,0,0,0.55)' : '0 28px 80px rgba(46,25,65,0.18)',
});

export const getMenuPaperSx = (theme: Theme): SystemStyleObject<Theme> => ({
  mt: 0.75,
  maxHeight: 340,
  borderRadius: '14px',
  backgroundImage: 'none',
  backgroundColor: theme.palette.app.surface,
  border: `1px solid ${theme.palette.app.borderSoft}`,
  boxShadow: isDark(theme) ? '0 18px 50px rgba(0,0,0,0.5)' : '0 18px 50px rgba(46,25,65,0.14)',
  '& .MuiList-root': { p: 0.6 },
  '& .MuiMenuItem-root': { borderRadius: '10px', minHeight: 40, fontSize: '0.9rem' },
});

export const getMenuProps = (theme: Theme) => ({
  slotProps: { paper: { sx: getMenuPaperSx(theme) } },
});

export const roundedFieldSx = (radius = '14px'): SystemStyleObject<Theme> => ({
  '& .MuiOutlinedInput-root': { borderRadius: radius },
});
