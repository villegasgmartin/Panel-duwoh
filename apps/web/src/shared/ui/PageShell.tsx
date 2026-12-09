import { Alert, Box, type AlertColor } from '@mui/material';
import type { ReactNode } from 'react';
import { Stack } from './Stack';

export function PageAlert({
  message,
  severity = 'error',
  onClose,
}: {
  message: string | null | undefined;
  severity?: AlertColor;
  onClose?: () => void;
}) {
  if (!message) return null;
  return (
    <Alert
      severity={severity}
      {...(onClose ? { onClose } : {})}
      sx={{ borderRadius: '18px', fontWeight: 700 }}
    >
      {message}
    </Alert>
  );
}

export function PageShell({
  loading = false,
  children,
  after,
}: {
  loading?: boolean;
  children: ReactNode;
  after?: ReactNode;
}) {
  return (
    <Box sx={{ width: '100%', maxWidth: 1280, mx: 'auto', pb: { xs: 4, md: 6 } }}>
      {!loading && <Stack spacing={{ xs: 2, md: 2.4 }}>{children}</Stack>}
      {after}
    </Box>
  );
}
