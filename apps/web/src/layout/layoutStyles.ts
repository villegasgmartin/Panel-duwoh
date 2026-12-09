import { alpha, type Theme } from '@mui/material/styles';
import type { SystemStyleObject } from '@mui/system';

export const DRAWER_WIDTH = { md: 248, lg: 264 } as const;
export const HEADER_HEIGHT = { xs: 64, md: 72 } as const;

export const px = <K extends string>(values: Record<K, number>) =>
  Object.fromEntries(
    Object.entries<number>(values).map(([key, value]) => [key, `${value}px`]),
  ) as Record<K, string>;

/** `clamp()` en vh: el menú se achica en pantallas bajas. */
export const vClamp = (min: number, vh: number, max: number) =>
  `clamp(${min}px, ${vh}vh, ${max}px)`;

export const softIconButtonSx = (theme: Theme): SystemStyleObject<Theme> => ({
  width: 40,
  height: 40,
  color: theme.palette.app.text,
  backgroundColor: theme.palette.app.surface,
  border: `1px solid ${theme.palette.app.borderSoft}`,
  borderRadius: '12px',
  transition: 'all 0.18s ease',
  '&:hover': {
    color: theme.palette.primary.main,
    backgroundColor: theme.palette.app.primarySoft,
    borderColor: alpha(theme.palette.primary.main, 0.3),
  },
});
