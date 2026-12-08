import type { PublicUser } from '@duwoh/shared';
import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { sessions, users, type Session } from '../db/schema/index.js';
import { HOUR, addMs, randomToken, sha256 } from '../lib/tokens.js';
import { formatRefreshToken } from './tokens.js';

/** Duración máxima de una sesión desde el login, aunque haya actividad. */
export const SESSION_MAX_AGE_MS = 8 * HOUR;
/** Si el token anterior llega dentro de este margen tras rotar, son dos pestañas a la vez. */
export const REFRESH_GRACE_MS = 30_000;

export const publicUserColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
};

export interface NewSession {
  session: Session;
  refreshToken: string;
}

export async function createSession(
  db: Database,
  userId: string,
  now: Date,
  meta: { userAgent: string | undefined; ip: string },
): Promise<NewSession> {
  const secret = randomToken();
  const [session] = await db
    .insert(sessions)
    .values({
      userId,
      refreshTokenHash: sha256(secret),
      expiresAt: addMs(now, SESSION_MAX_AGE_MS),
      lastUsedAt: now,
      userAgent: meta.userAgent?.slice(0, 500) ?? null,
      ip: meta.ip,
      createdAt: now,
    })
    .returning();
  if (!session) throw new Error('no se pudo crear la sesión');
  return { session, refreshToken: formatRefreshToken(session.id, secret) };
}

/** Sesión vigente (no revocada ni vencida) de un usuario activo, con los datos públicos del usuario. */
export async function findActiveSession(
  db: Database,
  sessionId: string,
  now: Date,
): Promise<{ session: Session; user: PublicUser } | null> {
  const [row] = await db
    .select({ session: sessions, user: publicUserColumns })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.id, sessionId),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
        eq(users.isActive, true),
      ),
    );
  return row ?? null;
}

/**
 * Rota el refresh token solo si el hash presentado sigue siendo el vigente (condición en el UPDATE:
 * si dos requests rotan a la vez, gana una). Devuelve el token nuevo o null si otra lo rotó antes.
 */
export async function rotateRefreshToken(
  db: Database,
  session: Session,
  presentedHash: string,
  now: Date,
): Promise<string | null> {
  const secret = randomToken();
  const updated = await db
    .update(sessions)
    .set({
      refreshTokenHash: sha256(secret),
      previousRefreshTokenHash: presentedHash,
      rotatedAt: now,
      lastUsedAt: now,
    })
    .where(and(eq(sessions.id, session.id), eq(sessions.refreshTokenHash, presentedHash)))
    .returning({ id: sessions.id });
  return updated.length > 0 ? formatRefreshToken(session.id, secret) : null;
}

export async function revokeSession(db: Database, sessionId: string, now: Date): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
}

/** Revoca todas las sesiones abiertas del usuario, salvo `exceptSessionId` si se indica. */
export async function revokeAllSessions(
  db: Pick<Database, 'update'>,
  userId: string,
  now: Date,
  exceptSessionId?: string,
): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        exceptSessionId ? ne(sessions.id, exceptSessionId) : undefined,
      ),
    );
}
