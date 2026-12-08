import { and, asc, count, eq, gt, lt } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { authRateLimits } from '../db/schema/index.js';
import { HOUR, MINUTE, sha256 } from '../lib/tokens.js';

export type RateLimitedAction = (typeof authRateLimits.$inferInsert)['action'];

export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * MINUTE;

/** La clave se guarda hasheada: ni la IP ni el email quedan en claro. */
export const rateLimitKey = (ip: string, email: string) => sha256(`${ip}|${email}`);

/** Si la clave superó el límite, devuelve los segundos a esperar; si no, null. */
export async function retryAfterSeconds(
  db: Database,
  action: RateLimitedAction,
  keyHash: string,
  now: Date,
): Promise<number | null> {
  const since = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
  const where = and(
    eq(authRateLimits.action, action),
    eq(authRateLimits.keyHash, keyHash),
    gt(authRateLimits.createdAt, since),
  );
  const [row] = await db.select({ n: count() }).from(authRateLimits).where(where);
  if ((row?.n ?? 0) < RATE_LIMIT_MAX) return null;

  // Se libera cuando el intento más viejo de la ventana sale de ella.
  const [oldest] = await db
    .select({ createdAt: authRateLimits.createdAt })
    .from(authRateLimits)
    .where(where)
    .orderBy(asc(authRateLimits.createdAt))
    .limit(1);
  const freeAt = (oldest?.createdAt.getTime() ?? now.getTime()) + RATE_LIMIT_WINDOW_MS;
  return Math.max(1, Math.ceil((freeAt - now.getTime()) / 1000));
}

export async function recordAttempt(
  db: Database,
  action: RateLimitedAction,
  keyHash: string,
  now: Date,
): Promise<void> {
  await db.insert(authRateLimits).values({ action, keyHash, createdAt: now });
  // Limpieza: lo de más de 24 h ya no cuenta para ninguna ventana.
  await db
    .delete(authRateLimits)
    .where(lt(authRateLimits.createdAt, new Date(now.getTime() - 24 * HOUR)));
}
