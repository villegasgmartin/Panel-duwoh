import { Box, type SxProps, type Theme } from '@mui/material';
import logoDark from '../assets/brand/logo-dark.svg';
import logoLight from '../assets/brand/logo-light.svg';
import { useThemeMode } from '../theme/useThemeMode';

/** Logotipo Duwoh: versión oficial (blanco + menta) en oscuro, una tinta violeta en claro. */
export function BrandLogo({ sx }: { sx?: SxProps<Theme> }) {
  const { isDark } = useThemeMode();
  return (
    <Box
      component="img"
      src={isDark ? logoDark : logoLight}
      alt="Duwoh"
      sx={[{ display: 'block', height: 'auto' }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
