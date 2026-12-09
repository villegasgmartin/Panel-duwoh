import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { PrimaryButton } from './Buttons';
import { TintChip } from './Chips';
import { Stack } from './Stack';

interface PageHeaderProps {
  /** Se mantiene por compatibilidad; el título ya no lleva ícono. */
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  chips?: string[];
  actionLabel?: string;
  onAction?: () => void;
  /** Reemplaza el botón por acciones propias. */
  actions?: ReactNode;
}

/** Encabezado de página: título y descripción a la izquierda, la acción principal a la derecha. */
export function PageHeader({
  title,
  description,
  chips = [],
  actionLabel,
  onAction,
  actions,
}: PageHeaderProps) {
  const theme = useTheme();
  const { app } = theme.palette;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'flex-end' }}
      justifyContent="space-between"
      spacing={2}
      sx={{ pt: { xs: 0.5, md: 1 } }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="h1"
          sx={{
            color: app.text,
            fontWeight: 500,
            fontSize: { xs: '1.5rem', md: '1.75rem' },
            lineHeight: 1.15,
          }}
        >
          {title}
        </Typography>

        {description && (
          <Typography
            sx={{
              mt: 0.75,
              color: app.secondary,
              fontSize: '0.9375rem',
              lineHeight: 1.5,
              maxWidth: 640,
            }}
          >
            {description}
          </Typography>
        )}

        {chips.length > 0 && (
          <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mt: 1.5, rowGap: 0.75 }}>
            {chips.map((label) => (
              <TintChip key={label} label={label} color={app.secondary} />
            ))}
          </Stack>
        )}
      </Box>

      {actions ??
        (actionLabel && (
          <PrimaryButton
            onClick={onAction}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end' } }}
          >
            {actionLabel}
          </PrimaryButton>
        ))}
    </Stack>
  );
}
