import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import SearchOffRoundedIcon from '@mui/icons-material/SearchOffRounded';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
  RESOURCE_ERRORS,
  TASK_STATUS_LABELS,
} from '@duwoh/shared';
import { Box, Button, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { getPortalProject } from '../../api/portal';
import { useApiData } from '../../shared/hooks/useApiData';
import {
  EmptyState,
  PageAlert,
  PageHeader,
  PageShell,
  ProjectAvatar,
  RowList,
  Stack,
  TintChip,
  getCardStyles,
} from '../../shared/ui';
import { formatDate } from '../../shared/utils/format';
import { taskStatusColor } from '../../shared/utils/statusColors';
import { MONO_FONT } from '../../theme/palette';
import { ProgressSummary } from './ProgressSummary';

/** Avance de un proyecto, en solo lectura: las tareas que el equipo marcó como visibles. */
export default function ProgressDetailPage() {
  const { id = '' } = useParams();
  const theme = useTheme();
  const { app } = theme.palette;
  const detail = useApiData(() => getPortalProject(id), id);
  const data = detail.data;

  const back = (
    <Button
      component={RouterLink}
      to="/avance"
      startIcon={<ArrowBackRoundedIcon />}
      sx={{ alignSelf: 'flex-start' }}
    >
      Avance
    </Button>
  );

  if (detail.error?.code === RESOURCE_ERRORS.NOT_FOUND || detail.error?.status === 404) {
    return (
      <PageShell>
        {back}
        <EmptyState
          icon={<SearchOffRoundedIcon />}
          title="Proyecto no encontrado"
          text="No existe o no estás invitado a seguirlo"
        />
      </PageShell>
    );
  }

  return (
    <PageShell loading={!data}>
      {back}
      <PageAlert message={detail.error?.message} />
      {data && (
        <>
          <Stack direction="row" alignItems="flex-end" spacing={2}>
            <ProjectAvatar project={data.project} size={48} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <PageHeader
                title={data.project.name}
                description={`${PROJECT_TYPE_LABELS[data.project.type]} · ${PROJECT_STATUS_LABELS[data.project.status]}`}
              />
            </Box>
          </Stack>
          <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2.5, md: 3 } }}>
            <ProgressSummary project={data.project} large />
          </Card>
          {data.tasks.length > 0 && (
            <RowList label="Tareas">
              {data.tasks.map((task) => (
                <Box
                  component="li"
                  key={task.id}
                  sx={{
                    px: { xs: 2, md: 2.5 },
                    py: 1.5,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr auto', md: 'minmax(0, 1fr) 120px 112px' },
                    alignItems: 'center',
                    columnGap: 2,
                    rowGap: 0.5,
                  }}
                >
                  <Typography
                    sx={{
                      fontSize: '0.875rem',
                      color: task.status === 'completada' ? app.secondary : app.text,
                    }}
                  >
                    {task.title}
                  </Typography>
                  <Box>
                    <TintChip
                      label={TASK_STATUS_LABELS[task.status]}
                      color={taskStatusColor(theme, task.status)}
                    />
                  </Box>
                  <Typography
                    sx={{
                      display: { xs: 'none', md: 'block' },
                      fontFamily: MONO_FONT,
                      fontSize: '0.75rem',
                      color: app.muted,
                    }}
                  >
                    {task.dueDate ? formatDate(task.dueDate) : '—'}
                  </Typography>
                </Box>
              ))}
            </RowList>
          )}
        </>
      )}
    </PageShell>
  );
}
