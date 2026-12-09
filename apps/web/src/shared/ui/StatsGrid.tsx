import { Box, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { getCardStyles, getSoftFadeSx } from './styles';

export interface StatItem {
  label: string;
  value: ReactNode;
  /** Comparación o contexto, por ejemplo "3 más que el mes pasado". */
  helper?: string;
  /** Valor más chico (textos largos en vez de números). */
  small?: boolean;
}

/** Tarjetas de cifras: etiqueta, número y contexto. Sin íconos ni minigráficos. */
export function StatsGrid({ items, columns = 4 }: { items: StatItem[]; columns?: number }) {
  const theme = useTheme();
  const { app } = theme.palette;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${columns}, 1fr)` },
        gap: { xs: 1.5, md: 2 },
      }}
    >
      {items.map((item, index) => (
        <Card
          key={item.label}
          elevation={0}
          sx={{
            ...getCardStyles(theme),
            ...getSoftFadeSx(Math.min(index, 5) * 50),
            p: 2.5,
            minWidth: 0,
          }}
        >
          <Typography noWrap sx={{ color: app.secondary, fontSize: '0.8125rem' }}>
            {item.label}
          </Typography>
          <Typography
            noWrap
            sx={{
              mt: 1,
              color: app.text,
              fontWeight: 500,
              fontSize: item.small ? '1.25rem' : { xs: '1.5rem', md: '1.75rem' },
              lineHeight: 1.1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {item.value}
          </Typography>
          {item.helper && (
            <Typography noWrap sx={{ mt: 0.75, color: app.muted, fontSize: '0.75rem' }}>
              {item.helper}
            </Typography>
          )}
        </Card>
      ))}
    </Box>
  );
}
