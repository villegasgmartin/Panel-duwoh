import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { Button, type ButtonProps } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { softTint } from './styles';

type PrimaryButtonProps = Omit<ButtonProps, 'startIcon'> & { icon?: ReactNode };

export function PrimaryButton({
  children,
  icon = <AddRoundedIcon />,
  sx,
  ...props
}: PrimaryButtonProps) {
  return (
    <Button
      variant="contained"
      startIcon={icon}
      sx={[
        {
          height: 40,
          px: 1.7,
          borderRadius: '12px',
          fontWeight: 800,
          boxShadow: 'none',
          whiteSpace: 'nowrap',
          fontSize: '0.84rem',
          '& .MuiButton-startIcon': { mr: 0.55 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {children}
    </Button>
  );
}

export function SoftButton({ children, sx, ...props }: ButtonProps) {
  const theme = useTheme();
  const c = theme.palette.primary.main;
  return (
    <Button
      variant="outlined"
      sx={[
        {
          minHeight: 40,
          px: 1.8,
          borderRadius: '14px',
          color: c,
          borderColor: alpha(c, 0.28),
          bgcolor: softTint(theme, c, 0.055, 0.08),
          fontWeight: 900,
          whiteSpace: 'nowrap',
          '&:hover': { borderColor: c, bgcolor: softTint(theme, c, 0.1, 0.14) },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {children}
    </Button>
  );
}
