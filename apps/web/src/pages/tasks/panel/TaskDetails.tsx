import type { Ref, Task } from '@duwoh/shared';
import { Box, Button } from '@mui/material';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../../api/client';
import { updateTask } from '../../../api/tasks';
import { FormError } from '../../../shared/ui';
import { formToUpdate, taskToForm, type TaskFormState } from '../taskForm';
import { TaskFields } from '../TaskFields';

interface TaskDetailsProps {
  task: Task;
  team: Ref[];
  canSetVisibility: boolean;
  disabled: boolean;
  onSaved: (task: Task) => void;
  onDirtyChange: (dirty: boolean) => void;
}

/** Los campos de la tarea, editables en el panel, con su botón de guardar. */
export function TaskDetails({
  task,
  team,
  canSetVisibility,
  disabled,
  onSaved,
  onDirtyChange,
}: TaskDetailsProps) {
  const [initial, setInitial] = useState<TaskFormState>(() => taskToForm(task));
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = formToUpdate(form, initial, canSetVisibility);
    if (!result.ok) return setError(result.error);
    setSaving(true);
    setError(null);
    try {
      const saved = await updateTask(task.id, result.data);
      const next = taskToForm(saved);
      setInitial(next);
      setForm(next);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar la tarea.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box
      component="form"
      onSubmit={(event) => void submit(event)}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <TaskFields
        form={form}
        set={set}
        team={team}
        disabled={disabled || saving}
        withVisibility={canSetVisibility}
      />
      <FormError message={error} />
      {!disabled && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          {dirty && (
            <Button onClick={() => setForm(initial)} disabled={saving}>
              Descartar
            </Button>
          )}
          <Button type="submit" variant="contained" disabled={saving || !dirty}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
