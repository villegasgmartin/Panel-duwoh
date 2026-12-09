const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** `2026-12-20` (o ISO) → `20 dic 2026`. Vacío si no hay fecha. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  // Una fecha sin hora se toma como día local, no UTC (si no, en Argentina muestra el día anterior).
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  // formatToParts: sin los "de" de es-AR ("1 de dic de 2026" → "1 dic 2026").
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })
    .formatToParts(date)
    .filter((part) => part.type !== 'literal')
    .map((part) => part.value.replace('.', ''))
    .join(' ');
}

export function formatLongDay(date: Date): string {
  return capitalize(
    new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(
      date,
    ),
  );
}

export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatMoney(amount: number, currency: 'ARS' | 'USD' = 'ARS'): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Iniciales para el avatar: "Martin Villegas" → "MV". */
export function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

/** Agrega `https://` si falta. */
export function normalizeUrl(url: string): string {
  const clean = url.trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
}

/** `https://www.cliente.com/ruta/` → `cliente.com/ruta`. */
export function getShortUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
