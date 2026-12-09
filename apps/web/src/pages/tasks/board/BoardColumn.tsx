import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { TASK_STATUS_LABELS, TASK_STATUSES, type Task, type TaskStatus } from '@duwoh/shared';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { MONO_FONT } from '../../../theme/palette';
import { TaskCard, type TaskCardActions } from './TaskCard';

const PREFIX = 'column:';
export const columnId = (status: TaskStatus) => `${PREFIX}${status}`;
export const statusOfColumn = (id: string): TaskStatus | null => {
  const status = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : null;
  return TASK_STATUSES.find((value) => value === status) ?? null;
};

function SortableTask(props: {
  task: Task;
  today: string;
  showProject: boolean;
  actions: TaskCardActions;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.task.id,
  });
  return (
    <Box
      component="li"
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-roledescription="tarea arrastrable"
      sx={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        borderRadius: '10px',
        touchAction: 'manipulation',
        '&:focus-visible': { outlineOffset: 2 },
      }}
    >
      <TaskCard {...props} />
    </Box>
  );
}

export function BoardColumn({
  id,
  status,
  tasks,
  today,
  showProject,
  actions,
  onCreate,
}: {
  id: string;
  status: TaskStatus;
  tasks: Task[];
  today: string;
  showProject: boolean;
  actions: TaskCardActions;
  onCreate?: ((status: TaskStatus) => void) | undefined;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  const { setNodeRef, isOver } = useDroppable({ id });
  const label = TASK_STATUS_LABELS[status];

  return (
    <Box
      component="section"
      aria-label={label}
      sx={{
        scrollSnapAlign: 'start',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        borderRadius: '14px',
        bgcolor: isOver ? app.surfaceSoft : app.surface,
        border: `1px solid ${app.borderSoft}`,
        transition: 'background-color 140ms ease-out',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, pt: 1.25, pb: 1 }}>
        <Typography component="h2" sx={{ fontSize: '0.875rem', fontWeight: 500, color: app.text }}>
          {label}
        </Typography>
        <Typography sx={{ fontFamily: MONO_FONT, fontSize: '0.75rem', color: app.muted }}>
          {tasks.length}
        </Typography>
        {onCreate && (
          <Tooltip title={`Nueva tarea en ${label}`}>
            <IconButton
              aria-label={`Nueva tarea en ${label}`}
              size="small"
              onClick={() => onCreate(status)}
              sx={{ ml: 'auto', borderRadius: '6px', color: app.muted, '& svg': { fontSize: 18 } }}
            >
              <AddRoundedIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <SortableContext
        id={id}
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <Box
          component="ul"
          ref={setNodeRef}
          sx={{
            m: 0,
            p: 1,
            pt: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            minHeight: 120,
            flex: 1,
          }}
        >
          {tasks.map((task) => (
            <SortableTask
              key={task.id}
              task={task}
              today={today}
              showProject={showProject}
              actions={actions}
            />
          ))}
          {tasks.length === 0 && (
            <Box
              component="li"
              sx={{ py: 3, textAlign: 'center', fontSize: '0.8125rem', color: app.muted }}
            >
              Sin tareas
            </Box>
          )}
        </Box>
      </SortableContext>
    </Box>
  );
}
