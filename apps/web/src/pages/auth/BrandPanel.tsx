import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import logoFull from '../../assets/brand/logo-full-dark.svg';
import { Stack } from '../../shared/ui/Stack';
import { AUTH, rise, vClamp } from './authStyles';

const FEATURES = [
  {
    icon: <BusinessRoundedIcon />,
    title: 'Clientes y dominios',
    text: 'Cada cliente con sus dominios y proyectos, en un solo lugar.',
  },
  {
    icon: <GroupsRoundedIcon />,
    title: 'Proyectos por equipo',
    text: 'Cada proyecto con su gente, sus etapas y su avance.',
  },
  {
    icon: <ChecklistRoundedIcon />,
    title: 'Tareas con checklist',
    text: 'Responsables, vencimientos y subtareas que se completan solas.',
  },
];

/** Columna izquierda del login (solo en escritorio). */
export function BrandPanel() {
  return (
    <Box sx={{ display: { xs: 'none', md: 'block' }, pr: 2 }}>
      <Box {...rise(0)}>
        <Box
          component="img"
          src={logoFull}
          alt="Duwoh"
          draggable={false}
          sx={{
            display: 'block',
            width: vClamp(180, 26, 260),
            height: 'auto',
            filter: `drop-shadow(0 10px 26px ${alpha(AUTH.mint, 0.18)})`,
          }}
        />
      </Box>

      <Box {...rise(80)} sx={{ mt: vClamp(18, 4.6, 40) }}>
        <Typography
          component="h2"
          sx={{
            fontWeight: 900,
            fontSize: { md: 'clamp(2rem, 5.2vh, 2.5rem)', lg: 'clamp(2.1rem, 5.6vh, 2.9rem)' },
            lineHeight: 1.08,
            letterSpacing: '-1.4px',
            maxWidth: 560,
          }}
        >
          El trabajo de Duwoh,{' '}
          <Box component="span" sx={{ color: AUTH.mint }}>
            en un solo panel.
          </Box>
        </Typography>
        <Typography
          sx={{
            mt: vClamp(10, 2, 16),
            color: AUTH.soft,
            fontSize: 'clamp(0.95rem, 2vh, 1.05rem)',
            lineHeight: 1.65,
            maxWidth: 500,
          }}
        >
          Clientes, proyectos y tareas del equipo, ordenados y al día.
        </Typography>
      </Box>

      <Stack sx={{ mt: vClamp(18, 4.2, 36), gap: vClamp(10, 2.1, 16) }}>
        {FEATURES.map((feature, index) => (
          <Stack
            key={feature.title}
            direction="row"
            spacing={1.6}
            alignItems="flex-start"
            {...rise(160 + index * 70)}
          >
            <Box
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: '12px',
                display: 'grid',
                placeItems: 'center',
                color: AUTH.mint,
                background: alpha(AUTH.mint, 0.1),
                border: `1px solid ${alpha(AUTH.mint, 0.22)}`,
                '& svg': { fontSize: 21 },
              }}
            >
              {feature.icon}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 750, fontSize: '0.98rem' }}>{feature.title}</Typography>
              <Typography
                sx={{
                  color: AUTH.muted,
                  fontSize: '0.88rem',
                  lineHeight: 1.5,
                  '@media (max-height: 800px)': { display: 'none' },
                }}
              >
                {feature.text}
              </Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
