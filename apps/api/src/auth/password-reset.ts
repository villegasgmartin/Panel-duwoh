import { and, eq, gt, isNotNull, isNull } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { passwordResetTokens, users, type userTokenPurpose } from '../db/schema/index.js';
import type { MailMessage } from '../lib/mailer.js';
import { MINUTE, addMs, randomToken, sha256 } from '../lib/tokens.js';
import { revokeAllSessions } from './sessions.js';

export const RESET_TOKEN_TTL_MS = 15 * MINUTE;

export type UserTokenPurpose = (typeof userTokenPurpose.enumValues)[number];

/**
 * Invalida los tokens pendientes del usuario con ese propósito y crea uno nuevo.
 * Devuelve el token en claro: va solo al email.
 */
export async function issueUserToken(
  db: Database,
  userId: string,
  purpose: UserTokenPurpose,
  ttlMs: number,
  now: Date,
): Promise<string> {
  const token = randomToken();
  await db.transaction(async (tx) => {
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokens.userId, userId),
          eq(passwordResetTokens.purpose, purpose),
          isNull(passwordResetTokens.usedAt),
        ),
      );
    await tx.insert(passwordResetTokens).values({
      userId,
      tokenHash: sha256(token),
      purpose,
      expiresAt: addMs(now, ttlMs),
      createdAt: now,
    });
  });
  return token;
}

export const issueResetToken = (db: Database, userId: string, now: Date) =>
  issueUserToken(db, userId, 'reset', RESET_TOKEN_TTL_MS, now);

/** Token vigente (sin usar, sin vencer) de un usuario activo con contraseña. */
export async function findValidResetToken(db: Database, token: string, now: Date) {
  const [row] = await db
    .select({
      tokenId: passwordResetTokens.id,
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(passwordResetTokens)
    .innerJoin(users, eq(users.id, passwordResetTokens.userId))
    .where(
      and(
        eq(passwordResetTokens.tokenHash, sha256(token)),
        eq(passwordResetTokens.purpose, 'reset'),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
        eq(users.isActive, true),
        isNotNull(users.passwordHash),
      ),
    );
  return row ?? null;
}

/**
 * En una transacción: marca el token como usado (si otra request lo usó antes, devuelve false),
 * guarda la contraseña, invalida los demás tokens y revoca todas las sesiones.
 */
export async function consumeResetToken(
  db: Database,
  found: { tokenId: string; userId: string },
  passwordHash: string,
  now: Date,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const used = await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(and(eq(passwordResetTokens.id, found.tokenId), isNull(passwordResetTokens.usedAt)))
      .returning({ id: passwordResetTokens.id });
    if (used.length === 0) return false;

    await tx.update(users).set({ passwordHash }).where(eq(users.id, found.userId));
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(and(eq(passwordResetTokens.userId, found.userId), isNull(passwordResetTokens.usedAt)));
    await revokeAllSessions(tx, found.userId, now);
    return true;
  });
}

export function resetPasswordEmail(to: string, name: string, link: string): MailMessage {
  const subject = 'Restablecer tu contraseña del Panel Duwoh';
  const text = [
    `Hola ${name}:`,
    '',
    'Pediste restablecer tu contraseña del Panel Duwoh. Entrá a este enlace para elegir una nueva:',
    link,
    '',
    'El enlace vence en 15 minutos y sirve una sola vez.',
    'Si no lo pediste, ignorá este email: tu contraseña no cambia.',
  ].join('\n');
  const html = `<p>Hola ${escapeHtml(name)}:</p>
<p>Pediste restablecer tu contraseña del Panel Duwoh. Entrá a este enlace para elegir una nueva:</p>
<p><a href="${escapeHtml(link)}">Restablecer contraseña</a></p>
<p>El enlace vence en 15 minutos y sirve una sola vez.<br>Si no lo pediste, ignorá este email: tu contraseña no cambia.</p>`;
  return { to, subject, text, html };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
