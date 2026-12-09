import { PROJECT_TYPE_LABELS, type Project } from '@duwoh/shared';
import { Box, Card, Link, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { getCardStyles } from '../../shared/ui';

const names = (refs: { name: string }[], empty: string) =>
  refs.length === 0 ? empty : refs.map((ref) => ref.name).join(', ');

/** Datos del proyecto: cliente, tipo, equipo, clientes invitados y descripción. */
export function ProjectInfo({ project }: { project: Project }) {
  const theme = useTheme();
  const { app } = theme.palette;
  const field = (label: string, value: ReactNode) => (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: '0.75rem', color: app.muted }}>{label}</Typography>
      <Typography component="div" sx={{ mt: 0.25, fontSize: '0.875rem', color: app.text }}>
        {value}
      </Typography>
    </Box>
  );

  return (
    <Card elevation={0} sx={{ ...getCardStyles(theme), p: { xs: 2, md: 2.5 } }}>
      <Box
        sx={{
          display: 'grid',
          columnGap: 3,
          rowGap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
        }}
      >
        {field(
          'Cliente',
          project.client ? (
            <Link
              component={RouterLink}
              to={`/clientes/${project.client.id}`}
              underline="hover"
              color="inherit"
            >
              {project.client.name}
            </Link>
          ) : (
            'Sin cliente'
          ),
        )}
        {field('Tipo', PROJECT_TYPE_LABELS[project.type])}
        {field('Equipo', names(project.members, 'Sin asignar'))}
        {field('Clientes invitados', names(project.viewers, 'Ninguno'))}
      </Box>
      {project.description && (
        <Typography
          sx={{
            mt: 2,
            pt: 2,
            borderTop: `1px solid ${app.borderSoft}`,
            fontSize: '0.875rem',
            color: app.secondary,
            whiteSpace: 'pre-line',
          }}
        >
          {project.description}
        </Typography>
      )}
    </Card>
  );
}
