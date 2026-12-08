import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { MINUTE } from '../lib/tokens.js';

export const ACCESS_TOKEN_TTL_MS = 15 * MINUTE;

const encoder = new TextEncoder();
const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

export interface AccessClaims {
  userId: string;
  sessionId: string;
}

/** JWT HS256 de 15 min, sin pasar del fin de la sesión. Devuelve el token y cuándo vence. */
export async function signAccessToken(
  claims: AccessClaims,
  secret: string,
  now: Date,
  sessionExpiresAt: Date,
): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(
    Math.min(now.getTime() + ACCESS_TOKEN_TTL_MS, sessionExpiresAt.getTime()),
  );
  const token = await new SignJWT({ sid: claims.sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.userId)
    .setIssuedAt(toSeconds(now))
    .setExpirationTime(toSeconds(expiresAt))
    .sign(encoder.encode(secret));
  return { token, expiresAt };
}

const payloadSchema = z.object({ sub: z.uuid(), sid: z.uuid() });

/** Null si la firma no coincide, venció o el contenido no tiene la forma esperada. */
export async function verifyAccessToken(
  token: string,
  secret: string,
  now: Date,
): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(secret), {
      algorithms: ['HS256'],
      currentDate: now,
    });
    const parsed = payloadSchema.safeParse(payload);
    return parsed.success ? { userId: parsed.data.sub, sessionId: parsed.data.sid } : null;
  } catch {
    return null;
  }
}

/** El refresh token viaja como `<sessionId>.<secreto>`. */
export function formatRefreshToken(sessionId: string, secret: string): string {
  return `${sessionId}.${secret}`;
}

export function parseRefreshToken(value: string): { sessionId: string; secret: string } | null {
  const dot = value.indexOf('.');
  if (dot < 0) return null;
  const sessionId = value.slice(0, dot);
  const secret = value.slice(dot + 1);
  if (!z.uuid().safeParse(sessionId).success || secret.length < 20) return null;
  return { sessionId, secret };
}
