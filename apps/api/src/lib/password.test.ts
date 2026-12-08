import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password (Argon2id)', () => {
  it('genera un hash argon2id con los parámetros de OWASP', async () => {
    const hash = await hashPassword('tornillo-Marte-violeta-1987!');
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it('no guarda la contraseña en claro y usa sal distinta cada vez', async () => {
    const a = await hashPassword('tornillo-Marte-violeta-1987!');
    const b = await hashPassword('tornillo-Marte-violeta-1987!');
    expect(a).not.toContain('tornillo');
    expect(a).not.toBe(b);
  });

  it('verifica la correcta y rechaza la incorrecta', async () => {
    const hash = await hashPassword('tornillo-Marte-violeta-1987!');
    expect(await verifyPassword(hash, 'tornillo-Marte-violeta-1987!')).toBe(true);
    expect(await verifyPassword(hash, 'tornillo-Marte-violeta-1988!')).toBe(false);
  });

  it('un hash corrupto cuenta como incorrecta, sin lanzar', async () => {
    expect(await verifyPassword('no-es-un-hash', 'lo-que-sea')).toBe(false);
  });
});
