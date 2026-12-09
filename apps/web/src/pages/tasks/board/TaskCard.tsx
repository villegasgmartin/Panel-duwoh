import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { TASK_PRIORITY_LABELS, type Task, type TaskPriority, type TaskStatus } from '@duwoh/shared';
import { Box, ButtonBase, Checkbox, IconButton, Tooltip, Typography } from '@mui/material';
import { useTheme, type Theme } from '@mui/material/styles';
import { useState, type MouseEvent } from 'react';
import { StatusDot, TintChip } from '../../../shared/ui';
import { dueState } from '../../../shared/utils/dates';
import { formatDate, initialsOf } from '../../../shared/utils/format';
import { MONO_FONT } from '../../../theme/palette';
import { useTimer } from '../../../timer/useTimer';
import { TaskTimerButton } from './TaskTimerButton';
import { checklistProgress } from './boardUtils';
import { TaskMenu } from './TaskMenu';

export interface TaskCardActions {
  onOpen: (task: Task) => void;
  onMoveTo: (task: Task, status: TaskStatus) => void;
  onToggleItem: (task: Task, itemId: string) => void;
  onDelete: (task: Task) => void;
  canDelete: (task: Task) => boolean;
}

const priorityColor = (theme: Theme, priority: TaskPriority) =>
  ({
    alta: theme.palette.app.danger,
    media: theme.palette.app.warning,
    baja: theme.palette.app.paused,
  })[priority];

const stop = (event: MouseEvent) => event.stopPropagation();

export function TaskCard({
  task,
  today,
  showProject,
  actions,
  dragging = false,
}: {
  task: Task;
  today: string;
  showProject: boolean;
  actions: TaskCardActions;
  dragging?: boolean;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const progress = checklistProgress(task);
  const due = task.dueDate && task.status !== 'completada' ? dueState(task.dueDate, today) : null;
  const dueColor = due === 'overdue' ? app.danger : due === 'today' ? app.warning : app.muted;
  const timer = useTimer();
  const running = timer.entry?.task.id === task.id;
  const meta = {
    display: 'flex',
    alignItems: 'center',
    gap: 0.375,
    color: app.muted,
    fontFamily: MONO_FONT,
    fontSize: '0.75rem',
  };

  return (
    <Box
      onClick={() => actions.onOpen(task)}
      sx={{
        position: 'relative',
        p: 1.5,
        borderRadius: '10px',
        bgcolor: app.surface,
        border: `1px solid ${running ? app.accent : app.borderSoft}`,
        cursor: 'pointer',
        boxShadow: dragging ? '0 12px 32px rgba(0,0,0,0.25)' : 'none',
        transition: 'border-color 140ms ease-out',
        '&:hover': { borderColor: app.outline },
        '&:hover .task-menu, & .task-menu[aria-expanded="true"], &:hover .task-timer': {
          opacity: 1,
        },
      }}
    >
      {showProject && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75, minWidth: 0 }}>
          <StatusDot color={task.project.color} />
          <Typography noWrap sx={{ fontSize: '0.75rem', color: app.secondary }}>
            {task.project.name}
          </Typography>
        </Box>
      )}
      <Typography
        sx={{ pr: 3, fontSize: '0.875rem', fontWeight: 500, color: app.text, lineHeight: 1.4 }}
      >
        {task.title}
      </Typography>

      <IconButton
        className="task-menu"
        aria-label={`Opciones de ${task.title}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(menu)}
        size="small"
        onClick={(event) => {
          stop(event);
          setMenu(event.currentTarget);
        }}
        sx={{
          position: 'absolute',
          top: 6,
          right: 6,
          borderRadius: '6px',
          color: app.muted,
          opacity: { xs: 1, md: 0 },
          transition: 'opacity 140ms ease-out',
          '&:focus-visible': { opacity: 1 },
          '& svg': { fontSize: 18 },
        }}
      >
        <MoreHorizRoundedIcon />
      </IconButton>
      <TaskMenu anchor={menu} task={task} actions={actions} onClose={() => setMenu(null)} />

      <Box
        sx={{
          mt: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
          minHeight: 20,
        }}
      >
        {task.priority && (
          <TintChip
            label={TASK_PRIORITY_LABELS[task.priority]}
            color={priorityColor(theme, task.priority)}
            height={20}
          />
        )}
        {task.dueDate && (
          <Typography
            title={due === 'overdue' ? 'Vencida' : due === 'today' ? 'Vence hoy' : 'Vencimiento'}
            sx={{ fontFamily: MONO_FONT, fontSize: '0.75rem', color: dueColor }}
          >
            {formatDate(task.dueDate)}
          </Typography>
        )}
        {progress && (
          <ButtonBase
            aria-expanded={expanded}
            aria-label={`Checklist ${progress}`}
            onClick={(event) => {
              stop(event);
              setExpanded((open) => !open);
            }}
            sx={{
              gap: 0.5,
              px: 0.5,
              borderRadius: '4px',
              color: app.muted,
              fontFamily: MONO_FONT,
              fontSize: '0.75rem',
              '&:hover': { color: app.text },
            }}
          >
            <ChecklistRoundedIcon sx={{ fontSize: 14 }} />
            {progress}
          </ButtonBase>
        )}
        {task.visibleToClient && (
          <Tooltip title="Visible para el cliente">
            <VisibilityRoundedIcon
              aria-label="Visible para el cliente"
              sx={{ fontSize: 14, color: app.muted }}
            />
          </Tooltip>
        )}
        {task.commentCount > 0 && (
          <Box component="span" title="Comentarios" sx={meta}>
            <ChatBubbleOutlineRoundedIcon sx={{ fontSize: 13 }} />
            {task.commentCount}
          </Box>
        )}
        {task.attachmentCount > 0 && (
          <Box component="span" title="Imágenes" sx={meta}>
            <ImageOutlinedIcon sx={{ fontSize: 14 }} />
            {task.attachmentCount}
          </Box>
        )}
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <TaskTimerButton task={task} trackedSeconds={task.trackedSeconds} />
          {task.assignee && (
            <Tooltip title={task.assignee.name}>
              <Box
                aria-label={`Responsable: ${task.assignee.name}`}
                sx={{
                  width: 22,
                  height: 22,
                  borderRadius: '6px',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: app.surfaceSoft,
                  color: app.secondary,
                  fontSize: '0.625rem',
                  fontWeight: 500,
                }}
              >
                {initialsOf(task.assignee.name)}
              </Box>
            </Tooltip>
          )}
        </Box>
      </Box>

      {expanded && (
        <Box component="ul" onClick={stop} sx={{ m: 0, mt: 1, p: 0, listStyle: 'none' }}>
          {task.checklist.map((item) => (
            <Box
              component="li"
              key={item.id}
              sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}
            >
              <Checkbox
                size="small"
                checked={item.done}
                onChange={() => actions.onToggleItem(task, item.id)}
                slotProps={{ input: { 'aria-label': item.text } }}
                sx={{ p: 0.25, '& svg': { fontSize: 18 } }}
              />
              <Typography
                sx={{
                  pt: 0.25,
                  fontSize: '0.8125rem',
                  color: item.done ? app.muted : app.secondary,
                  textDecoration: item.done ? 'line-through' : 'none',
                }}
              >
                {item.text}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
