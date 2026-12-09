import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import { Chip, IconButton, Tooltip, type SxProps, type Theme } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { Stack } from './Stack';
import { softTint } from './styles';

interface TintChipProps {
  label: ReactNode;
  icon?: ReactElement;
  color?: string;
  height?: number;
  sx?: SxProps<Theme>;
}

export function TintChip({ label, icon, color, height = 27, sx }: TintChipProps) {
  const theme = useTheme();
  const c = color ?? theme.palette.primary.main;
  return (
    <Chip
      size="small"
      {...(icon ? { icon } : {})}
      label={label}
      sx={[
        {
          height,
          borderRadius: '999px',
          color: c,
          backgroundColor: softTint(theme, c, 0.09, 0.15),
          border: `1px solid ${alpha(c, 0.18)}`,
          fontWeight: 850,
          '& .MuiChip-icon': { color: c, fontSize: 17 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}

interface IconActionProps {
  title: string;
  color?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  size?: number;
  disabled?: boolean;
  children: ReactNode;
}

export function IconAction({
  title,
  color,
  onClick,
  size = 40,
  disabled = false,
  children,
}: IconActionProps) {
  const theme = useTheme();
  const c = color ?? theme.palette.primary.main;
  return (
    <Tooltip title={title}>
      <span>
        <IconButton
          aria-label={title}
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            onClick?.(event);
          }}
          sx={{
            width: size,
            height: size,
            color: c,
            backgroundColor: alpha(c, 0.11),
            '&:hover': { backgroundColor: alpha(c, 0.17) },
          }}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}

export function EditDeleteActions({
  onEdit,
  onDelete,
  size = 40,
}: {
  onEdit: () => void;
  onDelete: () => void;
  size?: number;
}) {
  const theme = useTheme();
  return (
    <Stack direction="row" spacing={1}>
      <IconAction title="Editar" onClick={onEdit} size={size}>
        <EditRoundedIcon />
      </IconAction>
      <IconAction title="Eliminar" color={theme.palette.error.main} onClick={onDelete} size={size}>
        <DeleteRoundedIcon />
      </IconAction>
    </Stack>
  );
}
