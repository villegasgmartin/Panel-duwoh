import type { Task } from '@duwoh/shared';
import { describe, expect, it } from 'vitest';
import { summarize } from './homeUtils';

const me = { id: '00000000-0000-4000-8000-000000000001', name: 'Yo' };
const other = { id: '00000000-0000-4000-8000-000000000002', name: 'Otra' };
let seq = 0;
const task = (overrides: Partial<Task>): Task => ({
  id: `t${++seq}`,
  project: { id: 'p', name: 'P', color: '#2E1941' },
  title: `Tarea ${seq}`,
  description: null,
  status: 'pendiente',
  priority: null,
  dueDate: null,
  position: 0,
  checklist: [],
  visibleToClient: false,
  trackedSeconds: 0,
  commentCount: 0,
  attachmentCount: 0,
  assignee: me,
  createdBy: me,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('Inicio: resumen', () => {
  const today = '2026-12-09';
  const tasks = [
    task({ id: 'vencida', dueDate: '2026-12-01', status: 'en_progreso' }),
    task({ id: 'hoy', dueDate: today }),
    task({ id: 'semana', dueDate: '2026-12-12' }),
    task({ id: 'lejos', dueDate: '2027-01-30' }),
    task({ id: 'completa', dueDate: '2026-12-01', status: 'completada' }),
    task({ id: 'ajena', dueDate: '2026-12-10', assignee: other }),
  ];
  const summary = summarize(tasks, me.id, today);

  it('cuenta solo las mías abiertas', () => {
    expect(summary).toMatchObject({ inProgress: 1, overdue: 1, dueThisWeek: 2 });
  });

  it('para hoy: mías vencidas o que vencen hoy, la más vieja primero', () => {
    expect(summary.forToday.map((t) => t.id)).toEqual(['vencida', 'hoy']);
  });

  it('próximos vencimientos: de todos, los próximos 7 días sin hoy', () => {
    expect(summary.upcoming.map((t) => t.id)).toEqual(['ajena', 'semana']);
  });
});
