import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { Stack } from '../shared/ui';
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
          fontWeight: 850,
          fontSize: { xs: '1rem', sm: '1.08rem', md: '1.2rem' },
          lineHeight: 1.2,
          letterSpacing: '-0.3px',
        }}
      >
        {greetingFor(now.getHours())}
        {firstName && `, ${firstName}`}
      </Typography>
      <Typography
        noWrap
        sx={{
          color: theme.palette.app.secondary,
          fontSize: '0.82rem',
          fontWeight: 600,
          mt: 0.2,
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
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.8}
      sx={{
        height: 40,
        px: 1.5,
        borderRadius: '12px',
        border: `1px solid ${theme.palette.app.borderSoft}`,
        backgroundColor: theme.palette.app.surface,
        display: { xs: 'none', sm: 'flex' },
      }}
    >
      <AccessTimeRoundedIcon sx={{ fontSize: 18, color: theme.palette.primary.main }} />
      <Typography sx={{ fontWeight: 800, fontSize: '0.88rem', fontVariantNumeric: 'tabular-nums' }}>
        {formatTime(now)}
      </Typography>
    </Stack>
  );
}
