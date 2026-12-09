import type { TimeReportResponse } from '@duwoh/shared';
import { Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { formatHours } from '../../shared/utils/duration';
import { formatDate } from '../../shared/utils/format';
import { MONO_FONT } from '../../theme/palette';

/** Totales agrupados: una lista con barra fina; el más grande lleva el acento. */
export function TimeBreakdown({
  groups,
  byDay = false,
}: {
  groups: TimeReportResponse['groups'];
  byDay?: boolean;
}) {
  const theme = useTheme();
  const { app } = theme.palette;
  const max = Math.max(1, ...groups.map((group) => group.seconds));
  if (groups.length === 0) {
    return (
      <Typography sx={{ fontSize: '0.875rem', color: app.muted }}>
        Sin tiempo registrado en este rango
      </Typography>
    );
  }
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.25 }}>
      {groups.map((group) => (
        <Box component="li" key={group.key}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
            <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.text }}>
              {byDay ? formatDate(group.label) : group.label}
            </Typography>
            <Typography
              sx={{
                fontFamily: MONO_FONT,
                fontSize: '0.8125rem',
                color: app.text,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatHours(group.seconds)}
            </Typography>
          </Box>
          <Box
            sx={{
              mt: 0.5,
              height: 4,
              borderRadius: 99,
              bgcolor: alpha(app.text, 0.06),
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                width: `${(group.seconds / max) * 100}%`,
                height: '100%',
                borderRadius: 99,
                bgcolor: group.seconds === max ? app.accent : alpha(app.text, 0.28),
              }}
            />
          </Box>
        </Box>
      ))}
    </Box>
  );
}
