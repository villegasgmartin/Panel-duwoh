import type { CookieSerializeOptions } from '@fastify/cookie';
import type { FastifyReply } from 'fastify';
import type { AppConfig } from '../config/env.js';

export const ACCESS_COOKIE = 'duwoh_access';
export const REFRESH_COOKIE = 'duwoh_refresh';
/** El refresh solo viaja a /auth (refresh y logout), no en cada request. */
const REFRESH_PATH = '/auth';

function baseOptions(config: AppConfig): CookieSerializeOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    // En local la API corre en http://: con Secure el navegador no guardaría la cookie.
    secure: config.nodeEnv === 'production',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
  };
}

export interface IssuedTokens {
  accessToken: string;
  accessExpiresAt: Date;
  refreshToken: string;
  sessionExpiresAt: Date;
}

export function setAuthCookies(reply: FastifyReply, config: AppConfig, tokens: IssuedTokens) {
  const base = baseOptions(config);
  void reply
    .setCookie(ACCESS_COOKIE, tokens.accessToken, {
      ...base,
      path: '/',
      expires: tokens.accessExpiresAt,
    })
    .setCookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...base,
      path: REFRESH_PATH,
      expires: tokens.sessionExpiresAt,
    });
}

export function clearAuthCookies(reply: FastifyReply, config: AppConfig) {
  const base = baseOptions(config);
  void reply
    .clearCookie(ACCESS_COOKIE, { ...base, path: '/' })
    .clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}
