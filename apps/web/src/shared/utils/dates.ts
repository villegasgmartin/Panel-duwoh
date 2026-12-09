/** Fechas sin hora (`YYYY-MM-DD`) en la zona del navegador. */

const pad = (value: number) => String(value).padStart(2, '0');

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
}

export type DueState = 'overdue' | 'today' | 'soon' | 'later';

/** Vencida, vence hoy, vence en los próximos 7 días o más adelante. */
export function dueState(dueDate: string, today: string): DueState {
  if (dueDate < today) return 'overdue';
  if (dueDate === today) return 'today';
  return dueDate <= addDays(today, 7) ? 'soon' : 'later';
}
