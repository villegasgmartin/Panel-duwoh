import { Box, Card, type SxProps, type Theme } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { getCardStyles, getSoftFadeSx } from './styles';

/** Lista en una sola tarjeta: cada fila separada por un borde fino. Las filas son `<li>`. */
export function RowList({ label, children }: { label: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme), ...getSoftFadeSx(0), overflow: 'hidden' }}>
      <Box
        component="ul"
        aria-label={label}
        sx={{
          m: 0,
          p: 0,
          listStyle: 'none',
          '& > li + li': { borderTop: `1px solid ${theme.palette.app.borderSoft}` },
        }}
      >
        {children}
      </Box>
    </Card>
  );
}

/** Iniciales en un cuadrado neutro, para filas de personas y clientes. */
export function RowAvatar({ text, sx }: { text: string; sx?: SxProps<Theme> }) {
  const theme = useTheme();
  const { app } = theme.palette;
  return (
    <Box
      aria-hidden
      sx={[
        {
          flexShrink: 0,
          width: 32,
          height: 32,
          borderRadius: '8px',
          display: 'grid',
          placeItems: 'center',
          bgcolor: app.surfaceSoft,
          color: app.secondary,
          fontSize: '0.75rem',
          fontWeight: 500,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {text}
    </Box>
  );
}

/** Punto de estado de 8px (pago al día, atrasado, sin datos). */
export function StatusDot({ color, title }: { color: string; title?: string }) {
  return (
    <Box
      component="span"
      role={title ? 'img' : undefined}
      aria-label={title}
      title={title}
      sx={{ flexShrink: 0, width: 8, height: 8, borderRadius: '50%', bgcolor: color }}
    />
  );
}
