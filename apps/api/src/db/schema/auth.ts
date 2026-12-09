import {
  bigint,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/** Una fila por login. El refresh token rota; `expires_at` (login + 8 h) nunca cambia. */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 del secreto del refresh token vigente. */
    refreshTokenHash: text('refresh_token_hash').notNull(),
    /** SHA-256 del secreto anterior: si vuelve a usarse, es reuso (posible robo). */
    previousRefreshTokenHash: text('previous_refresh_token_hash'),
    rotatedAt: timestamptz('rotated_at'),
    expiresAt: timestamptz('expires_at').notNull(),
    lastUsedAt: timestamptz('last_used_at').notNull(),
    revokedAt: timestamptz('revoked_at'),
    userAgent: text('user_agent'),
    ip: text('ip'),
    createdAt: timestamptz('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('sessions_refresh_token_hash_unique').on(t.refreshTokenHash),
    index('sessions_user_id_idx').on(t.userId),
  ],
);

/** `reset`: recupero de contraseña (15 min). `invitation`: alta de un usuario nuevo (48 h). */
export const userTokenPurpose = pgEnum('user_token_purpose', ['reset', 'invitation']);

/** Tokens de un solo uso que llegan por email: recupero de contraseña e invitaciones. */
export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 del token enviado por email. */
    tokenHash: text('token_hash').notNull(),
    purpose: userTokenPurpose('purpose').notNull().default('reset'),
    expiresAt: timestamptz('expires_at').notNull(),
    usedAt: timestamptz('used_at'),
    createdAt: timestamptz('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('password_reset_tokens_token_hash_unique').on(t.tokenHash),
    index('password_reset_tokens_user_id_idx').on(t.userId),
  ],
);

export const authAction = pgEnum('auth_action', ['login', 'forgot_password', 'change_password']);

/** Intentos para el límite de login, recupero y cambio de contraseña. La clave es un SHA-256. */
export const authRateLimits = pgTable(
  'auth_rate_limits',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    action: authAction('action').notNull(),
    keyHash: text('key_hash').notNull(),
    createdAt: timestamptz('created_at').notNull(),
  },
  (t) => [
    index('auth_rate_limits_lookup_idx').on(t.action, t.keyHash, t.createdAt),
    // Para la limpieza de lo viejo (filtra solo por fecha).
    index('auth_rate_limits_created_at_idx').on(t.createdAt),
  ],
);

export type Session = typeof sessions.$inferSelect;
