import { TASK_STATUSES, type ReorderTasksRequest, type Task, type TaskStatus } from '@duwoh/shared';

export type Columns = Record<TaskStatus, Task[]>;

/**
 * Orden del tablero, igual al de la API: por proyecto (nombre, id) y, dentro de cada uno, por
 * posición. En el tablero de un proyecto queda solo la posición.
 */
function compareTasks(a: Task, b: Task): number {
  return (
    a.project.name.localeCompare(b.project.name, 'es') ||
    a.project.id.localeCompare(b.project.id) ||
    a.position - b.position ||
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function toColumns(tasks: Task[]): Columns {
  const columns = Object.fromEntries(
    TASK_STATUSES.map((status) => [status, [] as Task[]]),
  ) as Columns;
  for (const task of tasks) columns[task.status].push(task);
  for (const status of TASK_STATUSES) columns[status].sort(compareTasks);
  return columns;
}

/**
 * Posición nueva de una tarea que cae en `index` de la columna `status`. Solo cuentan las tareas de
 * su mismo proyecto (la posición es por proyecto y columna): promedio entre la de arriba y la de
 * abajo, o ±1 en los bordes.
 */
export function positionAt(
  columns: Columns,
  task: Task,
  status: TaskStatus,
  index: number,
): number {
  const rest = columns[status].filter((other) => other.id !== task.id);
  const sameProject = (other: Task) => other.project.id === task.project.id;
  const above = rest.slice(0, index).filter(sameProject).at(-1);
  const below = rest.slice(index).find(sameProject);
  if (above && below) return (above.position + below.position) / 2;
  if (above) return above.position + 1;
  if (below) return below.position - 1;
  return 0;
}

export interface Move {
  /** Las tareas con la movida aplicada (para la actualización optimista). */
  tasks: Task[];
  /** Lo que se manda a `PATCH /tasks/order`: solo la tarea movida. */
  items: ReorderTasksRequest['items'];
}

/** Mueve `taskId` a `status`, en `index` de esa columna (contando sin la tarea movida). */
export function moveTask(
  tasks: Task[],
  taskId: string,
  status: TaskStatus,
  index: number,
): Move | null {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return null;
  const columns = toColumns(tasks);
  // Soltada en su mismo lugar: nada que guardar.
  if (task.status === status && columns[status].indexOf(task) === index) return null;
  const position = positionAt(columns, task, status, index);
  if (task.status === status && task.position === position) return null;
  return {
    tasks: tasks.map((item) => (item.id === taskId ? { ...item, status, position } : item)),
    items: [{ id: taskId, status, position }],
  };
}

/** Índice donde cae una tarea soltada sobre otra (`overId`) o sobre la columna vacía. */
export function dropIndex(
  columns: Columns,
  activeId: string,
  status: TaskStatus,
  overId: string | null,
): number {
  const rest = columns[status].filter((task) => task.id !== activeId);
  if (!overId) return rest.length;
  const overIndex = rest.findIndex((task) => task.id === overId);
  if (overIndex === -1) return rest.length;
  // Bajando dentro de la misma columna, cae debajo de la tarea sobre la que se suelta.
  const from = columns[status].findIndex((task) => task.id === activeId);
  const to = columns[status].findIndex((task) => task.id === overId);
  return from !== -1 && from < to ? overIndex + 1 : overIndex;
}

/** `3/5` del checklist, o null si no tiene. */
export function checklistProgress(task: Pick<Task, 'checklist'>): string | null {
  if (task.checklist.length === 0) return null;
  return `${task.checklist.filter((item) => item.done).length}/${task.checklist.length}`;
}
