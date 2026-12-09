import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { MONO_FONT } from '../theme/palette';
import { formatLongDay, formatTime } from '../shared/utils/format';

function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export const greetingFor = (hour: number) =>
  hour < 6
    ? 'Buenas noches'
    : hour < 13
      ? 'Buen día'
      : hour < 20
        ? 'Buenas tardes'
        : 'Buenas noches';

export function Greeting({ name }: { name: string }) {
  const theme = useTheme();
  const now = useNow();
  const firstName = name.trim().split(/\s+/)[0] ?? '';

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        noWrap
        sx={{
          fontWeight: 500,
          fontSize: '0.9375rem',
          lineHeight: 1.3,
        }}
      >
        {greetingFor(now.getHours())}
        {firstName && `, ${firstName}`}
      </Typography>
      <Typography
        noWrap
        sx={{
          color: theme.palette.app.muted,
          fontSize: '0.8125rem',
          lineHeight: 1.3,
          display: { xs: 'none', sm: 'block' },
        }}
      >
        {formatLongDay(now)}
      </Typography>
    </Box>
  );
}

export function HeaderClock() {
  const theme = useTheme();
  const now = useNow();
  return (
    <Typography
      component="time"
      dateTime={now.toISOString()}
      sx={{
        px: 1,
        color: theme.palette.app.secondary,
        fontFamily: MONO_FONT,
        fontSize: '0.8125rem',
        fontVariantNumeric: 'tabular-nums',
        display: { xs: 'none', sm: 'block' },
      }}
    >
      {formatTime(now)}
    </Typography>
  );
}
