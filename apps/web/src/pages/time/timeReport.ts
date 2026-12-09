import type { TimeEntry } from '@duwoh/shared';
import { addDays, toIsoDate } from '../../shared/utils/dates';
import { decimalHours } from '../../shared/utils/duration';

export const RANGE_PRESETS = ['semana', 'mes', 'mes-pasado', '30-dias', 'personalizado'] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const RANGE_LABELS: Record<RangePreset, string> = {
  semana: 'Esta semana',
  mes: 'Este mes',
  'mes-pasado': 'Mes pasado',
  '30-dias': 'Últimos 30 días',
  personalizado: 'Personalizado',
};

export const isRangePreset = (value: string): value is RangePreset =>
  (RANGE_PRESETS as readonly string[]).includes(value);

/** Desde y hasta (`YYYY-MM-DD`, días locales) de cada rango. La semana arranca el lunes. */
export function presetRange(preset: RangePreset, today: Date, custom = { from: '', to: '' }) {
  const iso = toIsoDate(today);
  switch (preset) {
    case 'semana': {
      const sinceMonday = (today.getDay() + 6) % 7;
      return { from: addDays(iso, -sinceMonday), to: iso };
    }
    case 'mes':
      return { from: `${iso.slice(0, 8)}01`, to: iso };
    case 'mes-pasado': {
      const firstOfMonth = `${iso.slice(0, 8)}01`;
      const lastOfPrevious = addDays(firstOfMonth, -1);
      return { from: `${lastOfPrevious.slice(0, 8)}01`, to: lastOfPrevious };
    }
    case '30-dias':
      return { from: addDays(iso, -29), to: iso };
    case 'personalizado':
      return { from: custom.from || addDays(iso, -29), to: custom.to || iso };
  }
}

const csvCell = (value: string) =>
  /[",\n;]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/** CSV de registros (separado por comas, con encabezado). Las horas van en decimal. */
export function entriesToCsv(entries: TimeEntry[]): string {
  const header = ['Inicio', 'Fin', 'Horas', 'Persona', 'Proyecto', 'Tarea', 'Origen', 'Nota'];
  const rows = entries.map((entry) => [
    entry.startedAt,
    entry.endedAt ?? '',
    decimalHours(entry.seconds),
    entry.user.name,
    entry.project.name,
    entry.task.title,
    entry.source === 'manual' ? 'a mano' : 'cronómetro',
    entry.note ?? '',
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}
