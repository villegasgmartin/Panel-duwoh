import { AUTH_ERRORS, type PublicUser } from '@duwoh/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.js';
import type { Database } from '../db/client.js';
import { AppError } from '../lib/errors.js';
import type { Clock } from '../lib/tokens.js';
import { ACCESS_COOKIE } from './cookies.js';
import { findActiveSession } from './sessions.js';
import { verifyAccessToken } from './tokens.js';

export interface AuthContext {
  user: PublicUser;
  sessionId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Lo completa `authenticate`. Null en rutas públicas. */
    auth: AuthContext | null;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

interface AuthDeps {
  config: AppConfig;
  db: Database;
  clock: Clock;
}

/** Usuario de la sesión del access token, o null. Consulta la base en cada request. */
export async function resolveAuth(
  request: FastifyRequest,
  deps: AuthDeps,
): Promise<AuthContext | null> {
  const token = request.cookies[ACCESS_COOKIE];
  if (!token) return null;
  const now = deps.clock();
  const claims = await verifyAccessToken(token, deps.config.jwtAccessSecret, now);
  if (!claims) return null;
  const found = await findActiveSession(deps.db, claims.sessionId, now);
  if (!found || found.user.id !== claims.userId) return null;
  return { user: found.user, sessionId: found.session.id };
}

/**
 * - CSRF: toda request que modifica datos tiene que venir de WEB_ORIGIN.
 * - Devuelve `authenticate`, el preHandler de las rutas que requieren sesión.
 */
export function registerAuth(app: FastifyInstance, deps: AuthDeps) {
  app.decorateRequest('auth', null);

  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) return;
    if (request.headers.origin !== deps.config.webOrigin) {
      throw new AppError(403, AUTH_ERRORS.FORBIDDEN_ORIGIN, 'Origen no permitido.');
    }
  });

  return async function authenticate(request: FastifyRequest): Promise<void> {
    const auth = await resolveAuth(request, deps);
    if (!auth) {
      throw new AppError(401, AUTH_ERRORS.UNAUTHENTICATED, 'Tenés que iniciar sesión.');
    }
    request.auth = auth;
  };
}

/** Para handlers detrás de `authenticate`. */
export function requireAuth(request: FastifyRequest): AuthContext {
  if (!request.auth) {
    throw new AppError(401, AUTH_ERRORS.UNAUTHENTICATED, 'Tenés que iniciar sesión.');
  }
  return request.auth;
}
