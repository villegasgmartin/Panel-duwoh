import type { Task } from '@duwoh/shared';
import { Box, ButtonBase, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { SectionLabel, StatusDot, getCardStyles } from '../../shared/ui';
import { dueState } from '../../shared/utils/dates';
import { formatDate } from '../../shared/utils/format';
import { MONO_FONT } from '../../theme/palette';

/** Lista corta de tareas con su vencimiento; cada una lleva al tablero de su proyecto. */
export function TaskDueList({
  title,
  tasks,
  today,
  empty,
}: {
  title: string;
  tasks: Task[];
  today: string;
  empty: string;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme), display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ px: 2.5, pt: 2, pb: 1 }}>
        <SectionLabel title={title} />
      </Box>
      {tasks.length === 0 ? (
        <Typography sx={{ px: 2.5, pb: 2.5, pt: 1, fontSize: '0.875rem', color: app.muted }}>
          {empty}
        </Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0, pb: 1, listStyle: 'none' }}>
          {tasks.map((task) => {
            const state = task.dueDate ? dueState(task.dueDate, today) : 'later';
            const color =
              state === 'overdue' ? app.danger : state === 'today' ? app.warning : app.muted;
            return (
              <li key={task.id}>
                <ButtonBase
                  component={RouterLink}
                  to={`/proyectos/${task.project.id}`}
                  sx={{
                    width: '100%',
                    px: 2.5,
                    py: 1,
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto',
                    columnGap: 2,
                    alignItems: 'center',
                    textAlign: 'left',
                    '&:hover, &.Mui-focusVisible': { backgroundColor: app.surfaceSoft },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: '0.875rem', color: app.text }}>
                      {task.title}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                      <StatusDot color={task.project.color} />
                      <Typography noWrap sx={{ fontSize: '0.75rem', color: app.secondary }}>
                        {task.project.name}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography sx={{ fontFamily: MONO_FONT, fontSize: '0.75rem', color }}>
                    {state === 'today' ? 'hoy' : formatDate(task.dueDate ?? '')}
                  </Typography>
                </ButtonBase>
              </li>
            );
          })}
        </Box>
      )}
    </Card>
  );
}
