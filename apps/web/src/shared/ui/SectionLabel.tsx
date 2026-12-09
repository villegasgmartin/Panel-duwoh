import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { Stack } from './Stack';

interface SectionLabelProps {
  icon?: ReactNode;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}

/** Título de un bloque: ícono chico en color secundario y texto en minúsculas. */
export function SectionLabel({ icon, title, subtitle, action }: SectionLabelProps) {
  const theme = useTheme();
  const { app } = theme.palette;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'flex-start', sm: 'center' }}
      justifyContent="space-between"
      spacing={1}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        {icon && (
          <Box sx={{ display: 'flex', color: app.muted, '& svg': { fontSize: 18 } }}>{icon}</Box>
        )}
        <Box>
          <Typography sx={{ color: app.text, fontSize: '0.875rem', fontWeight: 500 }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ color: app.secondary, fontSize: '0.8125rem' }}>{subtitle}</Typography>
          )}
        </Box>
      </Stack>

      {action}
    </Stack>
  );
}
