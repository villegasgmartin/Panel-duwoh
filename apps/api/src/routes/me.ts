import { AUTH_ERRORS, changePasswordRequestSchema, type AuthUserResponse } from '@duwoh/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { assertStrongPassword } from '../auth/password-policy.js';
import { requireAuth } from '../auth/plugin.js';
import { rateLimitKey, releaseAttempt, reserveOrThrow } from '../auth/rate-limit.js';
import { revokeAllSessions } from '../auth/sessions.js';
import { users } from '../db/schema/index.js';
import { AppError } from '../lib/errors.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { parseBody } from '../lib/validation.js';
import type { RouteDeps } from './deps.js';

export function meRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { db, clock, authenticate } = deps;

  app.get('/me', { preHandler: authenticate }, async (request): Promise<AuthUserResponse> => {
    return { user: requireAuth(request).user };
  });

  app.patch('/me/password', { preHandler: authenticate }, async (request, reply) => {
    const auth = requireAuth(request);
    const { currentPassword, newPassword } = parseBody(changePasswordRequestSchema, request.body);

    const [user] = await db.select().from(users).where(eq(users.id, auth.user.id));
    if (!user?.passwordHash) {
      throw new AppError(
        400,
        AUTH_ERRORS.GOOGLE_ACCOUNT,
        'Tu cuenta entra con Google: no tiene contraseña para cambiar.',
      );
    }
    const now = clock();
    // Mismo límite que el login (5 cada 15 min), por usuario: una sesión robada no sirve para
    // adivinar la contraseña actual.
    const attemptId = await reserveOrThrow(
      db,
      'change_password',
      rateLimitKey('user', user.id),
      now,
      (seconds) => void reply.header('retry-after', String(seconds)),
    );
    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new AppError(400, AUTH_ERRORS.INVALID_CREDENTIALS, 'La contraseña actual no coincide.');
    }
    await releaseAttempt(db, attemptId);
    assertStrongPassword(newPassword, [user.email, user.name]);

    const passwordHash = await hashPassword(newPassword);
    await db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
      await revokeAllSessions(tx, user.id, now, auth.sessionId);
    });
    return reply.code(204).send();
  });
}
