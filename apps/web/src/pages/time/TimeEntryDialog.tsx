import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import type { TimeEntry } from '@duwoh/shared';
import { Box, TextField } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiRequestError } from '../../api/client';
import { createTimeEntry, updateTimeEntry } from '../../api/time';
import { FormDialog } from '../../shared/ui';
import { DateField } from '../../shared/ui/DateField';
import { emptyEntryForm, entryToForm, formToRange, type TimeEntryForm } from './timeEntryForm';

interface TimeEntryDialogProps {
  /** Registro a corregir; sin él, se carga uno nuevo en `taskId`. */
  entry?: TimeEntry;
  taskId?: string;
  onClose: () => void;
  onSaved: (entry: TimeEntry) => void;
}

/** Cargar o corregir un registro de tiempo a mano. */
export function TimeEntryDialog({ entry, taskId, onClose, onSaved }: TimeEntryDialogProps) {
  const [form, setForm] = useState<TimeEntryForm>(() =>
    entry ? entryToForm(entry) : emptyEntryForm(new Date()),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof TimeEntryForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const range = formToRange(form);
    if (!range.ok) return setError(range.error);
    const body = { startedAt: range.startedAt, endedAt: range.endedAt, note: form.note };
    setSaving(true);
    setError(null);
    try {
      const saved = entry
        ? await updateTimeEntry(entry.id, body)
        : await createTimeEntry(taskId ?? '', body);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'No se pudo guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDialog
      open
      onClose={onClose}
      onSubmit={(event) => void submit(event)}
      saving={saving}
      error={error}
      icon={<ScheduleRoundedIcon />}
      title={entry ? 'Corregir tiempo' : 'Agregar tiempo'}
      subtitle={
        entry
          ? `${entry.task.title} · ${entry.user.name}`
          : 'Para cuando te olvidaste el cronómetro'
      }
      submitLabel="Guardar"
      maxWidth="xs"
    >
      <DateField
        label="Día"
        value={form.date}
        onChange={(value) => set('date', value)}
        disabled={saving}
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
        <TextField
          label="Desde"
          type="time"
          value={form.start}
          onChange={(e) => set('start', e.target.value)}
          disabled={saving}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Hasta"
          type="time"
          value={form.end}
          onChange={(e) => set('end', e.target.value)}
          disabled={saving}
          helperText={form.end && form.end <= form.start ? 'Termina al día siguiente' : ' '}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Box>
      <TextField
        label="Nota"
        value={form.note}
        onChange={(e) => set('note', e.target.value)}
        disabled={saving}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        fullWidth
      />
    </FormDialog>
  );
}
