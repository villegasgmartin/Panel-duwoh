import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id (algoritmo por defecto de @node-rs/argon2) con los parámetros mínimos de OWASP:
 * 19 MiB de memoria, 2 iteraciones, paralelismo 1.
 */
export const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

/** Nunca lanza: un hash corrupto o vacío cuenta como contraseña incorrecta. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
