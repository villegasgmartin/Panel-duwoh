import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { TASK_STATUSES, type Task, type TaskStatus } from '@duwoh/shared';
import { Box } from '@mui/material';
import { useMemo, useState } from 'react';
import { toIsoDate } from '../../../shared/utils/dates';
import { BoardColumn, columnId, statusOfColumn } from './BoardColumn';
import { dropIndex, toColumns } from './boardUtils';
import { TaskCard, type TaskCardActions } from './TaskCard';

interface TaskBoardProps {
  tasks: Task[];
  /** En `/tareas` cada tarjeta muestra su proyecto. */
  showProject: boolean;
  actions: TaskCardActions;
  onMove: (taskId: string, status: TaskStatus, index: number) => void;
  /** Sin esto, las columnas no tienen botón "+". */
  onCreate?: ((status: TaskStatus) => void) | undefined;
}

/** Tablero de 4 columnas con arrastrar y soltar (mouse, touch y teclado). */
export function TaskBoard({ tasks, showProject, actions, onMove, onCreate }: TaskBoardProps) {
  const columns = useMemo(() => toColumns(tasks), [tasks]);
  const [active, setActive] = useState<Task | null>(null);
  const [today] = useState(() => toIsoDate(new Date()));
  const sensors = useSensors(
    // Con 6px de margen, un click abre la tarea en vez de arrastrarla.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const statusOf = (id: string): TaskStatus | null =>
    statusOfColumn(id) ?? tasks.find((task) => task.id === id)?.status ?? null;

  const handleStart = ({ active: { id } }: DragStartEvent) =>
    setActive(tasks.find((task) => task.id === id) ?? null);

  const handleEnd = ({ active: dragged, over }: DragEndEvent) => {
    setActive(null);
    if (!over) return;
    const status = statusOf(String(over.id));
    if (!status) return;
    const overTask = statusOfColumn(String(over.id)) ? null : String(over.id);
    onMove(String(dragged.id), status, dropIndex(columns, String(dragged.id), status, overTask));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleStart}
      onDragEnd={handleEnd}
      onDragCancel={() => setActive(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Para mover una tarea, apretá espacio, movela con las flechas y apretá espacio de nuevo para soltarla.',
        },
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '85vw 85vw 85vw 85vw', md: 'repeat(4, minmax(200px, 1fr))' },
          gap: 2,
          overflowX: 'auto',
          pb: 1,
          scrollSnapType: { xs: 'x mandatory', md: 'none' },
        }}
      >
        {TASK_STATUSES.map((status) => (
          <BoardColumn
            key={status}
            id={columnId(status)}
            status={status}
            tasks={columns[status]}
            today={today}
            showProject={showProject}
            actions={actions}
            onCreate={onCreate}
          />
        ))}
      </Box>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}>
        {active && (
          <TaskCard
            task={active}
            today={today}
            showProject={showProject}
            actions={actions}
            dragging
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}
