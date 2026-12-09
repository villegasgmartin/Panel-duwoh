import { describe, expect, it } from 'vitest';
import { entriesToCsv, presetRange } from './timeReport';
import { emptyEntryForm, formToRange } from './timeEntryForm';

// Miércoles 9 de diciembre de 2026, hora local.
const today = new Date(2026, 11, 9, 10, 0);

describe('rangos del reporte', () => {
  it('semana (desde el lunes), mes, mes pasado y 30 días', () => {
    expect(presetRange('semana', today)).toEqual({ from: '2026-12-07', to: '2026-12-09' });
    expect(presetRange('mes', today)).toEqual({ from: '2026-12-01', to: '2026-12-09' });
    expect(presetRange('mes-pasado', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(presetRange('30-dias', today)).toEqual({ from: '2026-11-10', to: '2026-12-09' });
    expect(presetRange('personalizado', today, { from: '2026-01-01', to: '2026-01-31' })).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
    });
  });
});

describe('CSV', () => {
  it('encabezado, horas en decimal y comillas cuando hace falta', () => {
    const csv = entriesToCsv([
      {
        id: '00000000-0000-4000-8000-000000000001',
        task: { id: '00000000-0000-4000-8000-000000000002', title: 'Home, versión "2"' },
        project: { id: '00000000-0000-4000-8000-000000000003', name: 'Web Sol', color: '#2E1941' },
        user: { id: '00000000-0000-4000-8000-000000000004', name: 'Brenda' },
        startedAt: '2026-12-09T12:00:00.000Z',
        endedAt: '2026-12-09T13:30:00.000Z',
        source: 'manual',
        note: null,
        seconds: 5400,
      },
    ]);
    expect(csv.split('\n')).toEqual([
      'Inicio,Fin,Horas,Persona,Proyecto,Tarea,Origen,Nota',
      '2026-12-09T12:00:00.000Z,2026-12-09T13:30:00.000Z,1.50,Brenda,Web Sol,"Home, versión ""2""",a mano,',
    ]);
  });
});

describe('registro a mano', () => {
  it('por defecto, la última hora', () => {
    expect(emptyEntryForm(today)).toMatchObject({
      date: '2026-12-09',
      start: '09:00',
      end: '10:00',
    });
  });

  it('si el fin es antes del inicio, termina al día siguiente', () => {
    const range = formToRange({ date: '2026-12-09', start: '23:00', end: '01:00', note: '' });
    expect(range.ok && (Date.parse(range.endedAt) - Date.parse(range.startedAt)) / 3_600_000).toBe(
      2,
    );
    expect(formToRange({ date: '', start: '10:00', end: '11:00', note: '' }).ok).toBe(false);
  });
});
