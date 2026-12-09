import type { Task } from '@duwoh/shared';
import { describe, expect, it } from 'vitest';
import { checklistProgress, dropIndex, moveTask, toColumns } from './boardUtils';

const project = (id: string, name: string) => ({ id, name, color: '#2E1941' });
const A = project('00000000-0000-4000-8000-00000000000a', 'Alfa');
const B = project('00000000-0000-4000-8000-00000000000b', 'Beta');

let seq = 0;
function task(overrides: Partial<Task>): Task {
  seq += 1;
  return {
    id: `t${seq}`,
    project: A,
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
    assignee: null,
    createdBy: { id: 'u', name: 'U' },
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('tablero: orden y movidas', () => {
  const t1 = task({ id: 'a1', position: 1 });
  const t2 = task({ id: 'a2', position: 2 });
  const t3 = task({ id: 'a3', position: 3 });
  const other = task({ id: 'b1', project: B, position: 0 });

  it('agrupa por proyecto y ordena por posición', () => {
    const columns = toColumns([other, t3, t1, t2]);
    expect(columns.pendiente.map((t) => t.id)).toEqual(['a1', 'a2', 'a3', 'b1']);
    expect(columns.en_progreso).toEqual([]);
  });

  it('entre dos tareas: el promedio', () => {
    const move = moveTask([t1, t2, t3], 'a3', 'pendiente', 1);
    expect(move?.items).toEqual([{ id: 'a3', status: 'pendiente', position: 1.5 }]);
  });

  it('a otra columna, arriba de todo: la primera menos 1', () => {
    const done = task({ id: 'a4', status: 'completada', position: 10 });
    const move = moveTask([t1, done], 'a1', 'completada', 0);
    expect(move?.items).toEqual([{ id: 'a1', status: 'completada', position: 9 }]);
    expect(move?.tasks.find((t) => t.id === 'a1')?.status).toBe('completada');
  });

  it('al final de la columna: la última más 1', () => {
    const move = moveTask([t1, t2, t3], 'a1', 'pendiente', 2);
    expect(move?.items).toEqual([{ id: 'a1', status: 'pendiente', position: 4 }]);
  });

  it('a una columna vacía: posición 0', () => {
    const move = moveTask([t1, t2], 'a1', 'pausada', 0);
    expect(move?.items).toEqual([{ id: 'a1', status: 'pausada', position: 0 }]);
  });

  it('solo cuentan las tareas del mismo proyecto', () => {
    // b1 queda debajo de a1..a3: su posición es la última de su proyecto + 1, sin mirar las de Alfa.
    const b2 = task({ id: 'b2', project: B, position: 5, status: 'completada' });
    const move = moveTask([t1, t2, t3, other, b2], 'b2', 'pendiente', 4);
    expect(move?.items).toEqual([{ id: 'b2', status: 'pendiente', position: 1 }]);
  });

  it('soltar en el mismo lugar no manda nada', () => {
    expect(moveTask([t1, t2, t3], 'a2', 'pendiente', 1)).toBeNull();
    expect(moveTask([t1], 'a1', 'pendiente', 0)).toBeNull();
  });

  it('bajando dentro de la columna cae debajo de la tarea destino', () => {
    const columns = toColumns([t1, t2, t3]);
    expect(dropIndex(columns, 'a1', 'pendiente', 'a2')).toBe(1);
    expect(dropIndex(columns, 'a3', 'pendiente', 'a1')).toBe(0);
    expect(dropIndex(columns, 'a1', 'pendiente', null)).toBe(2);
  });

  it('progreso del checklist', () => {
    expect(checklistProgress({ checklist: [] })).toBeNull();
    expect(
      checklistProgress({
        checklist: [
          { id: '1', text: 'a', done: true },
          { id: '2', text: 'b', done: false },
        ],
      }),
    ).toBe('1/2');
  });
});
