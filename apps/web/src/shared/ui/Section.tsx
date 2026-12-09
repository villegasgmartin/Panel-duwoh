import { Box, type SxProps, type Theme } from '@mui/material';
import type { ReactNode } from 'react';
import { getFadeInSx } from './styles';

export function Section({
  delay = 0,
  children,
  sx,
}: {
  delay?: number;
  children: ReactNode;
  sx?: SxProps<Theme>;
}) {
  return <Box sx={[getFadeInSx(delay), ...(Array.isArray(sx) ? sx : [sx])]}>{children}</Box>;
}
