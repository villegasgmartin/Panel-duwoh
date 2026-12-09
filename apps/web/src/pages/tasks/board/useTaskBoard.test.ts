import type { Task, UpdateTaskRequest } from '@duwoh/shared';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../../api/client';
import { task } from '../../../test/fixtures';
import { useTaskBoard } from './useTaskBoard';

const api = vi.hoisted(() => ({
  reorderFails: false,
  updates: [] as { id: string; body: UpdateTaskRequest }[],
  current: [] as Task[],
}));
vi.mock('../../../api/tasks', () => ({
  reorderTasks: () =>
    api.reorderFails
      ? Promise.reject(new ApiRequestError('NOT_FOUND', 'Alguna tarea no existe.', 404))
      : Promise.resolve(),
  updateTask: (id: string, body: UpdateTaskRequest) => {
    api.updates.push({ id, body });
    const found = api.current.find((t) => t.id === id);
    return Promise.resolve({ ...found, ...body });
  },
}));

describe('tablero: cambios optimistas', () => {
  const a = task({ title: 'A', position: 1 });
  const b = task({
    title: 'B',
    position: 2,
    checklist: [
      { id: 'i1', text: 'Logo', done: false },
      { id: 'i2', text: 'Textos', done: true },
    ],
  });

  beforeEach(() => {
    api.reorderFails = false;
    api.updates = [];
    api.current = [a, b];
  });

  function setup() {
    const onError = vi.fn<(message: string) => void>();
    const hook = renderHook(() => useTaskBoard(() => Promise.resolve([a, b]), 'k', onError));
    return { hook, onError };
  }

  it('si PATCH /tasks/order falla, la tarea vuelve a su lugar y se avisa', async () => {
    api.reorderFails = true;
    const { hook, onError } = setup();
    await waitFor(() => expect(hook.result.current.data).toHaveLength(2));
    act(() => hook.result.current.move(a.id, 'completada', 0));
    await waitFor(() => expect(onError).toHaveBeenCalledWith('Alguna tarea no existe.'));
    expect(hook.result.current.data?.find((t) => t.id === a.id)?.status).toBe('pendiente');
  });

  it('tildar un ítem manda el checklist completo', async () => {
    const { hook } = setup();
    await waitFor(() => expect(hook.result.current.data).toHaveLength(2));
    act(() => hook.result.current.toggleItem(b, 'i1'));
    await waitFor(() => expect(api.updates).toHaveLength(1));
    expect(api.updates[0]).toEqual({
      id: b.id,
      body: {
        checklist: [
          { id: 'i1', text: 'Logo', done: true },
          { id: 'i2', text: 'Textos', done: true },
        ],
      },
    });
  });
});
