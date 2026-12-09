import { AUTH_ERRORS } from '@duwoh/shared';
import { and, asc, count, eq, gt, lt } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { authRateLimits } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { HOUR, MINUTE, sha256 } from '../lib/tokens.js';

export type RateLimitedAction = (typeof authRateLimits.$inferInsert)['action'];

export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * MINUTE;

/** La clave se guarda hasheada: ni la IP ni el email quedan en claro. */
export const rateLimitKey = (...parts: string[]) => sha256(parts.join('|'));

export type Reservation = { ok: true; id: number } | { ok: false; retryAfterSeconds: number };

/**
 * Reserva un intento ANTES de verificar nada: inserta la fila y recién después cuenta las de la
 * ventana, incluida la propia. Así, aunque lleguen cien requests en paralelo, como mucho
 * RATE_LIMIT_MAX ven un conteo permitido (contar primero y registrar al final deja pasar a todas).
 *
 * Si se pasó del límite, borra su propia fila (para que el bloqueo dure 15 min desde los intentos
 * reales y no se estire con cada rechazo) y devuelve cuánto esperar.
 */
export async function reserveAttempt(
  db: Database,
  action: RateLimitedAction,
  keyHash: string,
  now: Date,
): Promise<Reservation> {
  const [inserted] = await db
    .insert(authRateLimits)
    .values({ action, keyHash, createdAt: now })
    .returning({ id: authRateLimits.id });
  if (!inserted) throw new Error('no se pudo registrar el intento');

  const window = and(
    eq(authRateLimits.action, action),
    eq(authRateLimits.keyHash, keyHash),
    gt(authRateLimits.createdAt, new Date(now.getTime() - RATE_LIMIT_WINDOW_MS)),
  );
  const [row] = await db.select({ n: count() }).from(authRateLimits).where(window);
  if ((row?.n ?? 0) <= RATE_LIMIT_MAX) {
    await purgeOldAttempts(db, now);
    return { ok: true, id: inserted.id };
  }

  await releaseAttempt(db, inserted.id);
  // Se libera cuando el intento más viejo de la ventana sale de ella.
  const [oldest] = await db
    .select({ createdAt: authRateLimits.createdAt })
    .from(authRateLimits)
    .where(window)
    .orderBy(asc(authRateLimits.createdAt))
    .limit(1);
  const freeAt = (oldest?.createdAt.getTime() ?? now.getTime()) + RATE_LIMIT_WINDOW_MS;
  return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((freeAt - now.getTime()) / 1000)) };
}

/** Descarta una reserva: el intento salió bien y no tiene que contar. */
export async function releaseAttempt(db: Database, id: number): Promise<void> {
  await db.delete(authRateLimits).where(eq(authRateLimits.id, id));
}

/** Lo de más de 24 h ya no cuenta para ninguna ventana. Usa el índice por `created_at`. */
export async function purgeOldAttempts(db: Database, now: Date): Promise<void> {
  await db
    .delete(authRateLimits)
    .where(lt(authRateLimits.createdAt, new Date(now.getTime() - 24 * HOUR)));
}

/**
 * Reserva o corta con 429 RATE_LIMITED. `setRetryAfter` pone la cabecera Retry-After.
 * Devuelve el id de la reserva para liberarla si el intento sale bien.
 */
export async function reserveOrThrow(
  db: Database,
  action: RateLimitedAction,
  keyHash: string,
  now: Date,
  setRetryAfter: (seconds: number) => void,
): Promise<number> {
  const reservation = await reserveAttempt(db, action, keyHash, now);
  if (reservation.ok) return reservation.id;
  setRetryAfter(reservation.retryAfterSeconds);
  throw new AppError(
    429,
    AUTH_ERRORS.RATE_LIMITED,
    'Demasiados intentos. Probá de nuevo en unos minutos.',
  );
}
