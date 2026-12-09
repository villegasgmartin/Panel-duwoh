import type { ChecklistItem, Task, TaskStatus } from '@duwoh/shared';
import { useCallback } from 'react';
import { ApiRequestError } from '../../../api/client';
import { reorderTasks, updateTask } from '../../../api/tasks';
import { useApiData } from '../../../shared/hooks/useApiData';
import { moveTask } from './boardUtils';

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiRequestError ? err.message : fallback;

/**
 * Tareas de un tablero, con cambios optimistas: se ven al instante y, si la API falla, vuelven a
 * como estaban y se avisa con `onError`.
 */
export function useTaskBoard(
  load: () => Promise<Task[]>,
  key: string,
  onError: (message: string) => void,
) {
  const data = useApiData(load, key);
  const { setData } = data;
  const tasks = data.data;

  /** Aplica `next` ya y, si `save` falla, vuelve atrás. `save` puede devolver la tarea final. */
  const optimistic = useCallback(
    async (next: Task[], save: () => Promise<Task | void>, fallback: string) => {
      const before = tasks;
      setData(() => next);
      try {
        const saved = await save();
        if (saved) setData((prev) => prev?.map((task) => (task.id === saved.id ? saved : task)));
      } catch (err) {
        setData(() => before);
        onError(messageOf(err, fallback));
      }
    },
    [tasks, setData, onError],
  );

  /** Arrastre: a `status`, en `index` de la columna. */
  const move = useCallback(
    (taskId: string, status: TaskStatus, index: number) => {
      if (!tasks) return;
      const result = moveTask(tasks, taskId, status, index);
      if (!result) return;
      void optimistic(result.tasks, () => reorderTasks(result.items), 'No se pudo mover la tarea.');
    },
    [tasks, optimistic],
  );

  /** "Mover a…": la API la pone arriba de la columna nueva. */
  const moveToColumn = useCallback(
    (task: Task, status: TaskStatus) => {
      if (!tasks || task.status === status) return;
      const top = Math.min(
        0,
        ...tasks
          .filter((other) => other.status === status && other.project.id === task.project.id)
          .map((other) => other.position),
      );
      const next = tasks.map((other) =>
        other.id === task.id ? { ...other, status, position: top - 1 } : other,
      );
      void optimistic(next, () => updateTask(task.id, { status }), 'No se pudo mover la tarea.');
    },
    [tasks, optimistic],
  );

  /** Tildar un ítem del checklist desde la tarjeta: se guarda al instante. */
  const toggleItem = useCallback(
    (task: Task, itemId: string) => {
      if (!tasks) return;
      const checklist: ChecklistItem[] = task.checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      );
      const next = tasks.map((other) => (other.id === task.id ? { ...other, checklist } : other));
      void optimistic(next, () => updateTask(task.id, { checklist }), 'No se pudo guardar.');
    },
    [tasks, optimistic],
  );

  /** Después de crear o editar desde el diálogo. */
  const upsert = useCallback(
    (saved: Task) =>
      setData((prev = []) =>
        prev.some((task) => task.id === saved.id)
          ? prev.map((task) => (task.id === saved.id ? saved : task))
          : [saved, ...prev],
      ),
    [setData],
  );

  const remove = useCallback(
    (id: string) => setData((prev) => prev?.filter((task) => task.id !== id)),
    [setData],
  );

  return { ...data, move, moveToColumn, toggleItem, upsert, remove };
}
