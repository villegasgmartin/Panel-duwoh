import { describe, expect, it } from 'vitest';
import { decimalHours, formatClock, formatHours, timeAgo } from './duration';

describe('duraciones', () => {
  it('formatHours: horas y minutos', () => {
    expect(formatHours(300)).toBe('0:05 h');
    expect(formatHours(8100)).toBe('2:15 h');
    expect(formatHours(43_200)).toBe('12:00 h');
    expect(formatHours(59)).toBe('0:00 h');
  });

  it('formatClock: minutos y segundos, con horas si pasa de una', () => {
    expect(formatClock(249)).toBe('04:09');
    expect(formatClock(3729)).toBe('1:02:09');
  });

  it('decimalHours para el CSV', () => {
    expect(decimalHours(5400)).toBe('1.50');
  });

  it('timeAgo', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    expect(timeAgo('2026-12-09T11:59:40Z', now)).toBe('recién');
    expect(timeAgo('2026-12-09T11:55:00Z', now)).toBe('hace 5 min');
    expect(timeAgo('2026-12-09T09:00:00Z', now)).toBe('hace 3 h');
  });
});
