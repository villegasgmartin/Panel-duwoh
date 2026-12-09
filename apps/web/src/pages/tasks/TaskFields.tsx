import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  type Ref,
  type TaskPriority,
  type TaskStatus,
} from '@duwoh/shared';
import { Box, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import { DateField } from '../../shared/ui/DateField';
import { ChecklistEditor } from './ChecklistEditor';
import type { TaskFormState } from './taskForm';

const grid = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } };

interface TaskFieldsProps {
  form: TaskFormState;
  set: <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) => void;
  team: Ref[];
  disabled: boolean;
  autoFocus?: boolean;
  /** Si puede tocar "Visible para el cliente" (admin o miembro del proyecto). */
  withVisibility: boolean;
}

/** Campos de una tarea: los usan el alta (diálogo) y el panel de la tarea. */
export function TaskFields({
  form,
  set,
  team,
  disabled,
  autoFocus = false,
  withVisibility,
}: TaskFieldsProps) {
  return (
    <>
      <TextField
        label="Título"
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus}
        required
        fullWidth
      />
      <TextField
        label="Descripción"
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        disabled={disabled}
        multiline
        minRows={2}
        fullWidth
      />
      <Box sx={grid}>
        <TextField
          select
          label="Estado"
          value={form.status}
          onChange={(e) => set('status', e.target.value as TaskStatus)}
          disabled={disabled}
          fullWidth
        >
          {TASK_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {TASK_STATUS_LABELS[status]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Prioridad"
          value={form.priority}
          onChange={(e) => set('priority', e.target.value as TaskPriority | '')}
          disabled={disabled}
          fullWidth
        >
          <MenuItem value="">Sin prioridad</MenuItem>
          {TASK_PRIORITIES.map((priority) => (
            <MenuItem key={priority} value={priority}>
              {TASK_PRIORITY_LABELS[priority]}
            </MenuItem>
          ))}
        </TextField>
        <DateField
          label="Vencimiento"
          value={form.dueDate}
          onChange={(value) => set('dueDate', value)}
          disabled={disabled}
        />
        <TextField
          select
          label="Responsable"
          value={form.assigneeId}
          onChange={(e) => set('assigneeId', e.target.value)}
          disabled={disabled}
          fullWidth
        >
          <MenuItem value="">Sin responsable</MenuItem>
          {team.map((person) => (
            <MenuItem key={person.id} value={person.id}>
              {person.name}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <ChecklistEditor
        items={form.checklist}
        onChange={(items) => set('checklist', items)}
        disabled={disabled}
      />
      {withVisibility && (
        <FormControlLabel
          control={
            <Switch
              checked={form.visibleToClient}
              onChange={(e) => set('visibleToClient', e.target.checked)}
              disabled={disabled}
            />
          }
          label="Visible para el cliente (aparece en el avance del proyecto)"
        />
      )}
    </>
  );
}
