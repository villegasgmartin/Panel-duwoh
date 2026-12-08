import { createHash, randomBytes } from 'node:crypto';

/** Secreto aleatorio en base64url (32 bytes = 256 bits). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/**
 * SHA-256 en hex. Alcanza para tokens aleatorios de 256 bits (no se pueden adivinar);
 * las contraseñas, en cambio, van con Argon2id.
 */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Reloj inyectable: los tests lo controlan para probar vencimientos sin esperar. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

export const addMs = (date: Date, ms: number) => new Date(date.getTime() + ms);
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
