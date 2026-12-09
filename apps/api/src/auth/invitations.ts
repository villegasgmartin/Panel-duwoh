import type { Role } from '@duwoh/shared';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { passwordResetTokens, users } from '../db/schema/index.js';
import type { MailMessage } from '../lib/mailer.js';
import { HOUR, sha256 } from '../lib/tokens.js';
import { escapeHtml, issueUserToken } from './password-reset.js';

export const INVITATION_TTL_MS = 48 * HOUR;

/** Usuario que ya eligió su contraseña (o entra con Google): la invitación no está pendiente. */
export const invitationAccepted = sql<boolean>`(${users.passwordHash} is not null or ${users.googleSub} is not null)`;

export const issueInvitationToken = (db: Database, userId: string, now: Date) =>
  issueUserToken(db, userId, 'invitation', INVITATION_TTL_MS, now);

/** Invitación vigente (sin usar, sin vencer) de un usuario activo que todavía no tiene contraseña. */
export async function findValidInvitation(db: Database, token: string, now: Date) {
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
        eq(passwordResetTokens.purpose, 'invitation'),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
        eq(users.isActive, true),
        isNull(users.passwordHash),
      ),
    );
  return row ?? null;
}

/**
 * En una transacción: marca el token como usado y guarda la contraseña, solo si el usuario
 * todavía no tenía una. Si otra request lo usó antes, devuelve false.
 */
export async function acceptInvitation(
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

    const updated = await tx
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.id, found.userId), isNull(users.passwordHash)))
      .returning({ id: users.id });
    if (updated.length === 0) return false;

    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(and(eq(passwordResetTokens.userId, found.userId), isNull(passwordResetTokens.usedAt)));
    return true;
  });
}

export function invitationEmail(to: string, name: string, link: string, role: Role): MailMessage {
  // A un cliente se lo invita a seguir el avance de su proyecto; al equipo, al panel.
  const intro =
    role === 'client'
      ? 'Te invitaron a seguir el avance de tu proyecto en el Panel Duwoh.'
      : 'Te invitaron al Panel Duwoh.';
  const subject =
    role === 'client'
      ? 'Seguí el avance de tu proyecto en el Panel Duwoh'
      : 'Te invitaron al Panel Duwoh';
  const text = [
    `Hola ${name}:`,
    '',
    `${intro} Entrá a este enlace para elegir tu contraseña:`,
    link,
    '',
    'El enlace vence en 48 horas y sirve una sola vez.',
    'Si no esperabas esta invitación, ignorá este email.',
  ].join('\n');
  const html = `<p>Hola ${escapeHtml(name)}:</p>
<p>${escapeHtml(intro)} Entrá a este enlace para elegir tu contraseña:</p>
<p><a href="${escapeHtml(link)}">Elegir contraseña</a></p>
<p>El enlace vence en 48 horas y sirve una sola vez.<br>Si no esperabas esta invitación, ignorá este email.</p>`;
  return { to, subject, text, html };
}
