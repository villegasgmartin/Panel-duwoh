import { describe, expect, it } from 'vitest';
import { domainSchema, taxIdSchema } from './clients.js';
import { progressPercent } from './portal.js';
import { hexColorSchema } from './projects.js';
import { checklistSchema } from './tasks.js';

describe('domainSchema', () => {
  it('normaliza protocolo, mayúsculas y barra final', () => {
    expect(domainSchema.parse(' https://Cliente.COM.ar/ ')).toBe('cliente.com.ar');
    expect(domainSchema.parse('sub.dominio.io')).toBe('sub.dominio.io');
  });
  it('rechaza lo que no es un dominio', () => {
    for (const value of ['cliente', 'con espacio.com', 'cliente.com/ruta', '-a.com', '']) {
      expect(domainSchema.safeParse(value).success).toBe(false);
    }
  });
});

describe('taxIdSchema (CUIT)', () => {
  it('acepta un CUIT válido, con o sin guiones', () => {
    expect(taxIdSchema.parse('20-12345678-6')).toBe('20123456786');
    expect(taxIdSchema.parse('30712345671')).toBe('30712345671');
  });
  it('rechaza dígito verificador incorrecto o largo distinto de 11', () => {
    for (const value of ['20123456789', '2012345678', 'abcdefghijk']) {
      expect(taxIdSchema.safeParse(value).success).toBe(false);
    }
  });
});

describe('hexColorSchema', () => {
  it('guarda en mayúsculas y exige #RRGGBB', () => {
    expect(hexColorSchema.parse('#2e1941')).toBe('#2E1941');
    expect(hexColorSchema.safeParse('#fff').success).toBe(false);
  });
});

describe('checklistSchema', () => {
  it('rechaza ids repetidos y textos vacíos', () => {
    expect(
      checklistSchema.safeParse([
        { id: 'a', text: 'Uno', done: false },
        { id: 'a', text: 'Dos', done: true },
      ]).success,
    ).toBe(false);
    expect(checklistSchema.safeParse([{ id: 'a', text: '  ', done: false }]).success).toBe(false);
  });
});

describe('progressPercent', () => {
  it('redondea hacia abajo: 100 solo con todas completas', () => {
    expect(progressPercent(199, 200)).toBe(99);
    expect(progressPercent(2, 3)).toBe(66);
    expect(progressPercent(3, 3)).toBe(100);
    expect(progressPercent(0, 0)).toBe(0);
  });
});
