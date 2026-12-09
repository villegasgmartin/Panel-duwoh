import type { PortalProject } from '@duwoh/shared';
import { Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { formatDate } from '../../shared/utils/format';
import { MONO_FONT } from '../../theme/palette';

/** Porcentaje grande, barra en el color del proyecto y conteo: el momento de la pantalla. */
export function ProgressSummary({
  project,
  large = false,
}: {
  project: PortalProject;
  large?: boolean;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  const { completed, total, percent } = project.progress;
  // El color del proyecto puede ser muy oscuro: en el tema oscuro, la barra usa el menta.
  const bar =
    theme.palette.mode === 'dark' && isDarkColor(project.color) ? app.accent : project.color;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography
          sx={{
            fontSize: large ? { xs: '2.5rem', md: '3rem' } : '1.75rem',
            fontWeight: 500,
            lineHeight: 1,
            color: app.text,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {percent}%
        </Typography>
        <Typography sx={{ fontSize: '0.8125rem', color: app.secondary }}>
          {total === 0
            ? 'Todavía sin tareas visibles'
            : `${completed} de ${total} tareas completas`}
        </Typography>
      </Box>
      <Box
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Avance de ${project.name}`}
        sx={{
          mt: 1.5,
          height: large ? 10 : 6,
          borderRadius: 99,
          bgcolor: alpha(app.text, 0.08),
          overflow: 'hidden',
        }}
      >
        <Box sx={{ width: `${percent}%`, height: '100%', borderRadius: 99, bgcolor: bar }} />
      </Box>
      {project.nextDueDate && (
        <Typography sx={{ mt: 1.25, fontSize: '0.8125rem', color: app.secondary }}>
          Próxima fecha prevista{' '}
          <Box component="span" sx={{ fontFamily: MONO_FONT, color: app.text }}>
            {formatDate(project.nextDueDate)}
          </Box>
        </Typography>
      )}
    </Box>
  );
}

/** Luminancia aproximada de un HEX `#RRGGBB`. */
function isDarkColor(hex: string): boolean {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 80;
}
