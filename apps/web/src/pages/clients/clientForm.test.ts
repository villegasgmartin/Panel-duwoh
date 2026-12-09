import { describe, expect, it } from 'vitest';
import { emptyClientForm, formToRequest, normalizeDomains, takenDomain } from './clientForm';
import { daysSince, isPaymentStale } from './clientUtils';

describe('formulario de cliente', () => {
  it('los campos vacíos van como null y las filas vacías no se mandan', () => {
    const result = formToRequest({ ...emptyClientForm(), name: ' Sol ', email: '', taxId: '' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      name: 'Sol',
      email: null,
      taxId: null,
      responsibleId: null,
      lastPaymentDate: null,
      domains: [],
    });
  });

  it('si ningún dominio es principal, lo es el primero', () => {
    expect(
      normalizeDomains([
        { domain: 'a.com', isPrimary: false },
        { domain: '', isPrimary: true },
        { domain: 'b.com', isPrimary: false },
      ]),
    ).toEqual([
      { domain: 'a.com', isPrimary: true },
      { domain: 'b.com', isPrimary: false },
    ]);
  });

  it('valida el CUIT con el schema de shared y dice qué campo falla', () => {
    const result = formToRequest({ ...emptyClientForm(), name: 'Sol', taxId: '20-12345678-0' });
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/^CUIT: /) });
  });

  it('normaliza los dominios (protocolo, mayúsculas)', () => {
    const result = formToRequest({
      ...emptyClientForm(),
      name: 'Sol',
      domains: [{ domain: 'https://Sol.com.ar/', isPrimary: true }],
    });
    expect(result.ok && result.data.domains).toEqual([{ domain: 'sol.com.ar', isPrimary: true }]);
  });

  it('encuentra el dominio que nombra DOMAIN_TAKEN', () => {
    const rows = [
      { domain: 'a.com', isPrimary: true },
      { domain: 'b.com', isPrimary: false },
    ];
    expect(takenDomain('El dominio b.com ya es de otro cliente.', rows)).toBe('b.com');
    expect(takenDomain('Algún dominio ya es de otro cliente.', rows)).toBeNull();
  });

  it('pago viejo: más de 35 días o sin fecha', () => {
    const today = new Date(2026, 11, 9);
    expect(daysSince('2026-12-01', today)).toBe(8);
    expect(isPaymentStale('2026-11-01', today)).toBe(true);
    expect(isPaymentStale('2026-11-20', today)).toBe(false);
    expect(isPaymentStale(null, today)).toBe(true);
  });
});
