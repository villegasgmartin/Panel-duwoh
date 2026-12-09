import type { TimeEntry } from '@duwoh/shared';
import { addDays, toIsoDate } from '../../shared/utils/dates';

/** Registro de tiempo como se edita: día, hora de inicio y de fin (hora local) y nota. */
export interface TimeEntryForm {
  date: string;
  start: string;
  end: string;
  note: string;
}

const hhmm = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export function entryToForm(entry: TimeEntry): TimeEntryForm {
  const start = new Date(entry.startedAt);
  return {
    date: toIsoDate(start),
    start: hhmm(start),
    end: entry.endedAt ? hhmm(new Date(entry.endedAt)) : '',
    note: entry.note ?? '',
  };
}

/** Por defecto: la última hora, terminando ahora. */
export function emptyEntryForm(now: Date): TimeEntryForm {
  const start = new Date(now.getTime() - 60 * 60 * 1000);
  return { date: toIsoDate(start), start: hhmm(start), end: hhmm(now), note: '' };
}

/**
 * Pasa el formulario a instantes ISO. Si el fin es igual o anterior al inicio, el registro
 * termina al día siguiente (trabajo de noche).
 */
export function formToRange(
  form: TimeEntryForm,
): { ok: true; startedAt: string; endedAt: string } | { ok: false; error: string } {
  if (!form.date || !/^\d{2}:\d{2}$/.test(form.start) || !/^\d{2}:\d{2}$/.test(form.end)) {
    return { ok: false, error: 'Completá el día y las horas.' };
  }
  const endDay = form.end <= form.start ? addDays(form.date, 1) : form.date;
  const startedAt = new Date(`${form.date}T${form.start}:00`);
  const endedAt = new Date(`${endDay}T${form.end}:00`);
  if (Number.isNaN(startedAt.getTime()) || Number.isNaN(endedAt.getTime())) {
    return { ok: false, error: 'Día u horas inválidos.' };
  }
  return { ok: true, startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString() };
}
