import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { Button, type ButtonProps } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';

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
          height: 36,
          px: 2,
          borderRadius: '10px',
          fontWeight: 500,
          boxShadow: 'none',
          whiteSpace: 'nowrap',
          fontSize: '0.875rem',
          '& .MuiButton-startIcon': { mr: 0.75, '& svg': { fontSize: 18 } },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {children}
    </Button>
  );
}

/** Acción secundaria: superficie elevada con borde fino y texto principal. */
export function SoftButton({ children, sx, ...props }: ButtonProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  return (
    <Button
      variant="outlined"
      sx={[
        {
          height: 36,
          px: 2,
          borderRadius: '10px',
          color: app.text,
          borderColor: app.borderSoft,
          bgcolor: app.surfaceSoft,
          fontWeight: 500,
          fontSize: '0.875rem',
          whiteSpace: 'nowrap',
          '& .MuiButton-startIcon': { mr: 0.75, '& svg': { fontSize: 18, color: app.secondary } },
          '&:hover': { borderColor: alpha(app.text, 0.16), bgcolor: app.surfaceSoft },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...props}
    >
      {children}
    </Button>
  );
}
