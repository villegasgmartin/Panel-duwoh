import type { AdminUser, AnyClient, Ref } from '@duwoh/shared';

export const PAYMENT_STALE_DAYS = 35;

export const primaryDomain = (client: AnyClient) =>
  client.domains.find((domain) => domain.isPrimary)?.domain ?? client.domains[0]?.domain ?? null;

/** Días desde el último pago (fecha sin hora, día local). `null` si no hay fecha. */
export function daysSince(date: string | null, today = new Date()): number | null {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return null;
  const then = new Date(y, m - 1, d);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((now.getTime() - then.getTime()) / 86_400_000);
}

export const isPaymentStale = (date: string | null, today = new Date()) => {
  const days = daysSince(date, today);
  return days === null || days > PAYMENT_STALE_DAYS;
};

/** Admins activos con la invitación aceptada: los únicos que pueden ser responsables. */
export const responsibleOptions = (users: AdminUser[]): Ref[] =>
  users
    .filter((user) => user.role === 'admin' && user.isActive && !user.invitationPending)
    .map(({ id, name }) => ({ id, name }));
