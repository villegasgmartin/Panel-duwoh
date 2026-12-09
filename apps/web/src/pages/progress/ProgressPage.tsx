import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS } from '@duwoh/shared';
import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { listPortalProjects } from '../../api/portal';
import { useApiData } from '../../shared/hooks/useApiData';
import {
  EmptyState,
  PageAlert,
  PageHeader,
  PageShell,
  ProjectAvatar,
  getCardStyles,
} from '../../shared/ui';
import { ProgressSummary } from './ProgressSummary';

export default function ProgressPage() {
  const theme = useTheme();
  const { app } = theme.palette;
  const projects = useApiData(listPortalProjects, 'portal');

  return (
    <PageShell loading={!projects.data && !projects.error}>
      <PageHeader title="Avance" description="El estado de tus proyectos con Duwoh." />
      <PageAlert message={projects.error?.message} />
      {projects.data?.length === 0 ? (
        <EmptyState icon={<TimelineRoundedIcon />} title="Todavía no tenés proyectos para seguir" />
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
          {(projects.data ?? []).map((project) => (
            <ButtonBase
              key={project.id}
              component={RouterLink}
              to={`/avance/${project.id}`}
              sx={{
                ...getCardStyles(theme),
                p: { xs: 2, md: 2.5 },
                display: 'block',
                textAlign: 'left',
                transition: 'border-color 140ms ease-out',
                '&:hover, &.Mui-focusVisible': { borderColor: app.outline },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                <ProjectAvatar project={project} size={36} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    noWrap
                    sx={{ fontSize: '0.9375rem', fontWeight: 500, color: app.text }}
                  >
                    {project.name}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary }}>
                    {PROJECT_TYPE_LABELS[project.type]} · {PROJECT_STATUS_LABELS[project.status]}
                  </Typography>
                </Box>
              </Box>
              <ProgressSummary project={project} />
            </ButtonBase>
          ))}
        </Box>
      )}
    </PageShell>
  );
}
