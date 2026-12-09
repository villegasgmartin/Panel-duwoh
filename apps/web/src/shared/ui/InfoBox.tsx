import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { Stack } from './Stack';

interface InfoBoxProps {
  icon?: ReactNode;
  /** El valor. */
  title?: ReactNode;
  /** La etiqueta: se muestra arriba del valor, chica y apagada. */
  subtitle?: ReactNode;
  /** Cantidad de líneas del título antes de cortar con "…". Sin valor: una línea. */
  clamp?: number;
  sx?: SxProps<Theme>;
  children?: ReactNode;
}

/** Dato de una ficha: etiqueta arriba, valor abajo, ícono opcional a la izquierda. Sin caja. */
export function InfoBox({ icon, title, subtitle, clamp, sx, children }: InfoBoxProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  return (
    <Stack
      direction="row"
      alignItems="flex-start"
      spacing={1.25}
      sx={[
        {
          py: 0.5,
          '& > svg': { color: app.muted, fontSize: 18, mt: subtitle ? 0.25 : 0.125, flexShrink: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {icon}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {subtitle && (
          <Typography sx={{ color: app.muted, fontSize: '0.75rem', lineHeight: 1.4 }}>
            {subtitle}
          </Typography>
        )}
        {title && (
          <Typography
            noWrap={!clamp}
            sx={{
              mt: subtitle ? 0.25 : 0,
              color: app.text,
              fontSize: '0.875rem',
              lineHeight: 1.45,
              ...(clamp && {
                display: '-webkit-box',
                WebkitLineClamp: clamp,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                overflowWrap: 'anywhere',
              }),
            }}
          >
            {title}
          </Typography>
        )}
        {children}
      </Box>
    </Stack>
  );
}
