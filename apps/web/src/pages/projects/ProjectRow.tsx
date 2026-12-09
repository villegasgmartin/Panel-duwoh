import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS, type Project } from '@duwoh/shared';
import { Box, ButtonBase, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { ProjectAvatar, TintChip } from '../../shared/ui';
import { projectStatusColor } from '../../shared/utils/statusColors';
import { MONO_FONT } from '../../theme/palette';
import { openTaskCount } from './projectForm';

/** Columnas: proyecto, estado, tipo, equipo, tareas abiertas. */
const COLUMNS = 'minmax(0, 1fr) 104px 112px 96px 112px';

export function ProjectRow({ project }: { project: Project }) {
  const theme = useTheme();
  const { app } = theme.palette;
  const open = openTaskCount(project);
  const archived = project.archivedAt !== null;

  return (
    <li>
      <ButtonBase
        component={RouterLink}
        to={`/proyectos/${project.id}`}
        sx={{
          width: '100%',
          px: { xs: 2, md: 2.5 },
          py: 1.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: COLUMNS },
          alignItems: 'center',
          columnGap: 2,
          rowGap: 1,
          textAlign: 'left',
          opacity: archived ? 0.6 : 1,
          transition: 'background-color 140ms ease-out',
          '&:hover, &.Mui-focusVisible': { backgroundColor: app.surfaceSoft },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <ProjectAvatar project={project} size={32} />
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 500, color: app.text }}>
              {project.name}
              {archived && (
                <Typography
                  component="span"
                  sx={{ ml: 1, fontSize: '0.8125rem', color: app.muted }}
                >
                  archivado
                </Typography>
              )}
            </Typography>
            <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary, mt: 0.25 }}>
              {project.client?.name ?? 'Sin cliente'}
            </Typography>
          </Box>
        </Box>
        <Box>
          <TintChip
            label={PROJECT_STATUS_LABELS[project.status]}
            color={projectStatusColor(theme, project.status)}
          />
        </Box>
        <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary }}>
          {PROJECT_TYPE_LABELS[project.type]}
        </Typography>
        <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary }}>
          {project.members.length === 1 ? '1 persona' : `${project.members.length} personas`}
        </Typography>
        <Typography
          noWrap
          sx={{
            fontFamily: MONO_FONT,
            fontSize: '0.75rem',
            color: app.muted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {open === 1 ? '1 tarea abierta' : `${open} tareas abiertas`}
        </Typography>
      </ButtonBase>
    </li>
  );
}
