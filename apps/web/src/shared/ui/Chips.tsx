import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import { Chip, IconButton, Tooltip, type SxProps, type Theme } from '@mui/material';
import { useTheme } from '@mui/material/styles';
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

export function TintChip({ label, icon, color, height = 24, sx }: TintChipProps) {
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
          borderRadius: '6px',
          color: c,
          backgroundColor: softTint(theme, c, 0.08, 0.12),
          border: 'none',
          fontWeight: 500,
          fontSize: '0.75rem',
          '& .MuiChip-label': { px: 1 },
          '& .MuiChip-icon': { color: c, fontSize: 14, ml: 0.75 },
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
  size = 32,
  disabled = false,
  children,
}: IconActionProps) {
  const theme = useTheme();
  const { app } = theme.palette;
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
            borderRadius: '8px',
            color: app.secondary,
            transition: 'background-color 140ms ease-out, color 140ms ease-out',
            '& svg': { fontSize: 18 },
            '&:hover': { backgroundColor: app.surfaceSoft, color: color ?? app.text },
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
  size = 32,
}: {
  onEdit: () => void;
  onDelete: () => void;
  size?: number;
}) {
  const theme = useTheme();
  return (
    <Stack direction="row" spacing={0.5}>
      <IconAction title="Editar" onClick={onEdit} size={size}>
        <EditRoundedIcon />
      </IconAction>
      <IconAction title="Eliminar" color={theme.palette.error.main} onClick={onDelete} size={size}>
        <DeleteRoundedIcon />
      </IconAction>
    </Stack>
  );
}
