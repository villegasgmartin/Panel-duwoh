const pad = (value: number) => String(value).padStart(2, '0');

/** Total de horas y minutos: `0:05 h`, `2:15 h`, `12:00 h`. */
export function formatHours(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return `${Math.floor(minutes / 60)}:${pad(minutes % 60)} h`;
}

/** Cronómetro: `04:09` hasta la hora, `1:02:09` después. */
export function formatClock(seconds: number): string {
  const total = Math.floor(Math.max(0, seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Hora decimal para el CSV (Excel la suma sin problemas): 5400 → `1.50`. */
export const decimalHours = (seconds: number) => (seconds / 3600).toFixed(2);

/** `2026-12-09T15:30:00.000Z` → `12:30` (hora local). */
export function formatHourMinute(iso: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Hace cuánto, corto: "recién", "hace 5 min", "hace 3 h", o la fecha. */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace('.', '');
}
