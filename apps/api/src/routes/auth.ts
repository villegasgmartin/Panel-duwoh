import {
  AUTH_ERRORS,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resetPasswordRequestSchema,
  type AuthUserResponse,
} from '@duwoh/shared';
import { and, eq, isNotNull } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  setAuthCookies,
} from '../auth/cookies.js';
import { assertStrongPassword } from '../auth/password-policy.js';
import {
  consumeResetToken,
  findValidResetToken,
  issueResetToken,
  resetPasswordEmail,
} from '../auth/password-reset.js';
import {
  rateLimitKey,
  recordAttempt,
  retryAfterSeconds,
  type RateLimitedAction,
} from '../auth/rate-limit.js';
import {
  REFRESH_GRACE_MS,
  createSession,
  publicUserColumns,
  revokeAllSessions,
  revokeSession,
  rotateRefreshToken,
} from '../auth/sessions.js';
import { parseRefreshToken, signAccessToken, verifyAccessToken } from '../auth/tokens.js';
import { sessions, users, type Session } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { randomToken, sha256 } from '../lib/tokens.js';
import { parseBody } from '../lib/validation.js';
import type { RouteDeps } from './deps.js';

/** Hash de relleno: si el email no existe se verifica igual, para no revelar qué cuentas existen. */
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomToken()));

export function authRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { config, db, clock, mailer } = deps;

  async function enforceRateLimit(
    reply: FastifyReply,
    action: RateLimitedAction,
    keyHash: string,
    now: Date,
  ) {
    const wait = await retryAfterSeconds(db, action, keyHash, now);
    if (wait !== null) {
      void reply.header('retry-after', String(wait));
      throw new AppError(
        429,
        AUTH_ERRORS.RATE_LIMITED,
        'Demasiados intentos. Probá de nuevo en unos minutos.',
      );
    }
  }

  async function issueSessionCookies(
    reply: FastifyReply,
    session: Pick<Session, 'id' | 'userId' | 'expiresAt'>,
    refreshToken: string,
    now: Date,
  ) {
    const access = await signAccessToken(
      { userId: session.userId, sessionId: session.id },
      config.jwtAccessSecret,
      now,
      session.expiresAt,
    );
    setAuthCookies(reply, config, {
      accessToken: access.token,
      accessExpiresAt: access.expiresAt,
      refreshToken,
      sessionExpiresAt: session.expiresAt,
    });
  }

  function unauthenticated(reply: FastifyReply, code: string, message: string): never {
    clearAuthCookies(reply, config);
    throw new AppError(401, code, message);
  }

  app.post('/auth/login', async (request, reply): Promise<AuthUserResponse> => {
    const { email, password } = parseBody(loginRequestSchema, request.body);
    const now = clock();
    const key = rateLimitKey(request.ip, email);
    await enforceRateLimit(reply, 'login', key, now);

    const [user] = await db.select().from(users).where(eq(users.email, email));
    const valid = user?.passwordHash
      ? await verifyPassword(user.passwordHash, password)
      : await verifyPassword(await getDummyHash(), password).then(() => false);

    if (!user || !valid || !user.isActive) {
      await recordAttempt(db, 'login', key, now);
      throw new AppError(401, AUTH_ERRORS.INVALID_CREDENTIALS, 'Email o contraseña incorrectos.');
    }

    const { session, refreshToken } = await createSession(db, user.id, now, {
      userAgent: request.headers['user-agent'],
      ip: request.ip,
    });
    await issueSessionCookies(reply, session, refreshToken, now);
    return { user: { id: user.id, email: user.email, name: user.name, role: user.role } };
  });

  app.post('/auth/refresh', async (request, reply): Promise<AuthUserResponse> => {
    const parsed = parseRefreshToken(request.cookies[REFRESH_COOKIE] ?? '');
    if (!parsed) unauthenticated(reply, AUTH_ERRORS.UNAUTHENTICATED, 'Tenés que iniciar sesión.');
    const now = clock();

    const [row] = await db
      .select({ session: sessions, user: publicUserColumns, isActive: users.isActive })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.id, parsed.sessionId));
    if (!row || row.session.revokedAt || row.session.expiresAt <= now || !row.isActive) {
      unauthenticated(
        reply,
        AUTH_ERRORS.UNAUTHENTICATED,
        'La sesión venció. Iniciá sesión de nuevo.',
      );
    }
    const { session } = row;
    const presented = sha256(parsed.secret);

    if (presented === session.refreshTokenHash) {
      const refreshToken = await rotateRefreshToken(db, session, presented, now);
      if (refreshToken) {
        await issueSessionCookies(reply, session, refreshToken, now);
        return { user: row.user };
      }
      // Otra request rotó este mismo token un instante antes: es la carrera de dos pestañas.
      throw new AppError(401, AUTH_ERRORS.SESSION_STALE, 'La sesión se renovó en otra pestaña.');
    }

    const withinGrace =
      presented === session.previousRefreshTokenHash &&
      session.rotatedAt !== null &&
      now.getTime() - session.rotatedAt.getTime() < REFRESH_GRACE_MS;
    if (withinGrace) {
      // Sin borrar cookies: la otra respuesta ya dejó las nuevas.
      throw new AppError(401, AUTH_ERRORS.SESSION_STALE, 'La sesión se renovó en otra pestaña.');
    }

    // Token viejo usado de nuevo: posible robo. Se cierran todas las sesiones del usuario.
    await revokeAllSessions(db, session.userId, now);
    request.log.warn({ userId: session.userId }, 'reuso de refresh token: sesiones revocadas');
    unauthenticated(reply, AUTH_ERRORS.SESSION_REVOKED, 'Por seguridad se cerró la sesión.');
  });

  app.post('/auth/logout', async (request, reply) => {
    const now = clock();
    const sessionId = await sessionToLogout(request, now);
    if (sessionId) await revokeSession(db, sessionId, now);
    clearAuthCookies(reply, config);
    return reply.code(204).send();
  });

  /** La sesión del access token o, si venció, la del refresh token (solo si su secreto coincide). */
  async function sessionToLogout(request: FastifyRequest, now: Date): Promise<string | null> {
    const access = request.cookies[ACCESS_COOKIE];
    const claims = access ? await verifyAccessToken(access, config.jwtAccessSecret, now) : null;
    if (claims) return claims.sessionId;

    const parsed = parseRefreshToken(request.cookies[REFRESH_COOKIE] ?? '');
    if (!parsed) return null;
    const [session] = await db.select().from(sessions).where(eq(sessions.id, parsed.sessionId));
    const presented = sha256(parsed.secret);
    const matches =
      session &&
      (presented === session.refreshTokenHash || presented === session.previousRefreshTokenHash);
    return matches ? session.id : null;
  }

  app.post('/auth/forgot-password', async (request, reply) => {
    const { email } = parseBody(forgotPasswordRequestSchema, request.body);
    const now = clock();
    const key = rateLimitKey(request.ip, email);
    await enforceRateLimit(reply, 'forgot_password', key, now);
    await recordAttempt(db, 'forgot_password', key, now);

    // Las cuentas de Google no tienen contraseña: no se les manda nada.
    const [user] = await db
      .select({ id: users.id, email: users.email, name: users.name })
      .from(users)
      .where(and(eq(users.email, email), eq(users.isActive, true), isNotNull(users.passwordHash)));

    if (user) {
      const token = await issueResetToken(db, user.id, now);
      const link = `${config.webOrigin}/restablecer/${token}`;
      // Sin esperar al proveedor: el tiempo de respuesta no revela si la cuenta existe.
      mailer.send(resetPasswordEmail(user.email, user.name, link)).catch((error: unknown) => {
        request.log.error(
          { reason: error instanceof Error ? error.message : 'desconocido' },
          'no se pudo enviar el email de recupero',
        );
      });
    }
    return reply.code(202).send();
  });

  app.post('/auth/reset-password', async (request, reply) => {
    const { token, password } = parseBody(resetPasswordRequestSchema, request.body);
    const now = clock();
    const invalid = () =>
      new AppError(400, AUTH_ERRORS.INVALID_RESET_TOKEN, 'El enlace no es válido o ya venció.');

    const found = await findValidResetToken(db, token, now);
    if (!found) throw invalid();
    assertStrongPassword(password, [found.email, found.name]);

    const consumed = await consumeResetToken(db, found, await hashPassword(password), now);
    if (!consumed) throw invalid();
    return reply.code(204).send();
  });
}
