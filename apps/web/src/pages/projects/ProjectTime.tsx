import { Box, Card, Link, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink } from 'react-router-dom';
import { getTimeReport } from '../../api/time';
import { useApiData } from '../../shared/hooks/useApiData';
import { SectionLabel, getCardStyles } from '../../shared/ui';
import { formatHours } from '../../shared/utils/duration';
import { MONO_FONT } from '../../theme/palette';
import { TimeBreakdown } from '../time/TimeBreakdown';

/** Desde el inicio de todo: el reporte necesita un rango, y no hay registros anteriores. */
const SINCE_ALWAYS = '2020-01-01';

/** Tiempo del proyecto (solo admin): total, últimos 30 días y por persona. */
export function ProjectTime({ projectId, version }: { projectId: string; version: number }) {
  const theme = useTheme();
  const { app } = theme.palette;
  const total = useApiData(
    () => getTimeReport({ projectId, groupBy: 'user', from: SINCE_ALWAYS }),
    `project-time:${projectId}:${version}`,
  );
  const recent = useApiData(
    () => getTimeReport({ projectId }),
    `project-time-30:${projectId}:${version}`,
  );
  const figure = { fontFamily: MONO_FONT, fontSize: '1.5rem', color: app.text, lineHeight: 1.2 };

  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2, md: 2.5 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 2 }}>
        <SectionLabel title="Tiempo" />
        <Link
          component={RouterLink}
          to={`/tiempo?projectId=${projectId}&rango=30-dias&groupBy=user`}
          underline="hover"
          sx={{ fontSize: '0.8125rem', color: app.secondary }}
        >
          Ver detalle
        </Link>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: '200px 200px minmax(0, 1fr)' },
          gap: 3,
        }}
      >
        <Box>
          <Typography sx={figure}>
            {total.data ? formatHours(total.data.totalSeconds) : '—'}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: app.muted }}>En total</Typography>
        </Box>
        <Box>
          <Typography sx={figure}>
            {recent.data ? formatHours(recent.data.totalSeconds) : '—'}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: app.muted }}>Últimos 30 días</Typography>
        </Box>
        <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' } }}>
          {total.data && <TimeBreakdown groups={total.data.groups} />}
        </Box>
      </Box>
    </Card>
  );
}
