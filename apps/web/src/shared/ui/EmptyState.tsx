import { Box, Card, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { PrimaryButton } from './Buttons';
import { Stack } from './Stack';
import { getSoftFadeSx } from './styles';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  text?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
  actionIcon,
}: EmptyStateProps) {
  const theme = useTheme();
  const { app } = theme.palette;

  return (
    <Card
      elevation={0}
      sx={{
        ...getSoftFadeSx(40),
        borderRadius: '14px',
        border: `1px dashed ${alpha(app.text, 0.14)}`,
        backgroundColor: 'transparent',
      }}
    >
      <Stack
        alignItems="center"
        sx={{ px: { xs: 3, md: 4 }, py: { xs: 5, md: 7 }, textAlign: 'center' }}
      >
        <Box
          sx={{
            mb: 2,
            width: 40,
            height: 40,
            borderRadius: '10px',
            display: 'grid',
            placeItems: 'center',
            color: app.muted,
            backgroundColor: app.surfaceSoft,
            '& svg': { fontSize: 20 },
          }}
        >
          {icon}
        </Box>

        <Typography component="h2" sx={{ color: app.text, fontSize: '1rem', fontWeight: 500 }}>
          {title}
        </Typography>

        {text && (
          <Typography
            sx={{
              mt: 0.5,
              mb: actionLabel ? 2.5 : 0,
              maxWidth: 420,
              color: app.secondary,
              fontSize: '0.875rem',
              lineHeight: 1.55,
            }}
          >
            {text}
          </Typography>
        )}

        {actionLabel && (
          <PrimaryButton onClick={onAction} {...(actionIcon ? { icon: actionIcon } : {})}>
            {actionLabel}
          </PrimaryButton>
        )}
      </Stack>
    </Card>
  );
}
