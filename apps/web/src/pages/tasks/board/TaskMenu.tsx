import { TASK_STATUS_LABELS, TASK_STATUSES, type Task } from '@duwoh/shared';
import { Divider, ListSubheader, Menu, MenuItem } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { getMenuPaperSx } from '../../../shared/ui';
import type { TaskCardActions } from './TaskCard';

/** Menú de la tarjeta: editar, "Mover a…" (también sirve en celular, sin arrastrar) y borrar. */
export function TaskMenu({
  anchor,
  task,
  actions,
  onClose,
}: {
  anchor: HTMLElement | null;
  task: Task;
  actions: TaskCardActions;
  onClose: () => void;
}) {
  const theme = useTheme();
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <Menu
      anchorEl={anchor}
      open={Boolean(anchor)}
      onClose={onClose}
      onClick={(event) => event.stopPropagation()}
      slotProps={{ paper: { sx: { ...getMenuPaperSx(theme), minWidth: 200 } } }}
    >
      <MenuItem onClick={run(() => actions.onOpen(task))}>Editar</MenuItem>
      <Divider />
      <ListSubheader sx={{ lineHeight: '32px', bgcolor: 'transparent', fontSize: '0.75rem' }}>
        Mover a
      </ListSubheader>
      {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
        <MenuItem key={status} onClick={run(() => actions.onMoveTo(task, status))}>
          {TASK_STATUS_LABELS[status]}
        </MenuItem>
      ))}
      {actions.canDelete(task) && <Divider />}
      {actions.canDelete(task) && (
        <MenuItem onClick={run(() => actions.onDelete(task))} sx={{ color: 'error.main' }}>
          Borrar
        </MenuItem>
      )}
    </Menu>
  );
}
