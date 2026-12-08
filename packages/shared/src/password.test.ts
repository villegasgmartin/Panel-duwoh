import { describe, expect, it } from 'vitest';
import { emailSchema, passwordSchema } from './index.js';
import { checkPasswordStrength } from './password-strength.js';

describe('passwordSchema', () => {
  it('exige al menos 12 caracteres', () => {
    expect(passwordSchema.safeParse('corta123').success).toBe(false);
    expect(passwordSchema.safeParse('a'.repeat(12)).success).toBe(true);
  });

  it('rechaza contraseñas gigantes', () => {
    expect(passwordSchema.safeParse('a'.repeat(257)).success).toBe(false);
  });
});

describe('checkPasswordStrength', () => {
  it('acepta una contraseña larga y poco predecible', () => {
    const result = checkPasswordStrength('tornillo-Marte-violeta-1987!');
    expect(result.ok).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(3);
  });

  it('rechaza contraseñas largas pero débiles', () => {
    const result = checkPasswordStrength('contraseña123');
    expect(result.ok).toBe(false);
    expect(result.problems.length).toBeGreaterThan(0);
  });

  it('rechaza contraseñas cortas', () => {
    expect(checkPasswordStrength('X7#kq9').ok).toBe(false);
  });

  it('penaliza usar datos del propio usuario', () => {
    const withoutInputs = checkPasswordStrength('martinduwoh2026');
    const withInputs = checkPasswordStrength('martinduwoh2026', ['martin', 'duwoh']);
    expect(withInputs.score).toBeLessThanOrEqual(withoutInputs.score);
  });
});

describe('emailSchema', () => {
  it('normaliza espacios y mayúsculas', () => {
    expect(emailSchema.parse('  Martin@Duwoh.COM ')).toBe('martin@duwoh.com');
  });

  it('rechaza emails inválidos', () => {
    expect(emailSchema.safeParse('no-es-un-email').success).toBe(false);
  });
});
