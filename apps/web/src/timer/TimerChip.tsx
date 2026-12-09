import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import { Box, ButtonBase, IconButton, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useLocation, useNavigate } from 'react-router-dom';
import { StatusDot } from '../shared/ui';
import { formatClock } from '../shared/utils/duration';
import { MONO_FONT } from '../theme/palette';
import { FORGOTTEN_AFTER_SECONDS, useElapsed, useTimer } from './useTimer';

/** El cronómetro en la barra superior: tarea, tiempo, pausa y stop. Solo si hay uno corriendo. */
export function TimerChip() {
  const theme = useTheme();
  const { app } = theme.palette;
  const { entry, busy, pause, stop } = useTimer();
  const elapsed = useElapsed(entry);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!entry) return null;

  const forgotten = elapsed >= FORGOTTEN_AFTER_SECONDS;
  // Abre la tarea en el tablero en el que esté (o en el de su proyecto).
  const board = pathname === '/tareas' ? '/tareas' : `/proyectos/${entry.project.id}`;
  const iconSx = { width: 30, height: 30, color: app.secondary, '& svg': { fontSize: 18 } };

  return (
    <Box
      role="group"
      aria-label="Cronómetro"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        minWidth: 0,
        pl: 1.25,
        pr: 0.5,
        height: 38,
        borderRadius: '10px',
        border: `1px solid ${forgotten ? app.warning : app.borderSoft}`,
        bgcolor: app.surface,
      }}
    >
      <Tooltip
        title={
          forgotten ? '¿Te olvidaste el cronómetro?' : `${entry.task.title} · ${entry.project.name}`
        }
      >
        <ButtonBase
          onClick={() => void navigate(`${board}?tarea=${entry.task.id}`)}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, borderRadius: '6px' }}
        >
          <StatusDot color={entry.project.color} />
          <Typography
            noWrap
            sx={{
              display: { xs: 'none', sm: 'block' },
              maxWidth: 180,
              fontSize: '0.8125rem',
              color: app.text,
            }}
          >
            {entry.task.title}
          </Typography>
          <Typography
            sx={{
              fontFamily: MONO_FONT,
              fontSize: '0.8125rem',
              color: forgotten ? app.warning : app.accent,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatClock(elapsed)}
          </Typography>
        </ButtonBase>
      </Tooltip>
      <IconButton aria-label="Pausar cronómetro" onClick={pause} disabled={busy} sx={iconSx}>
        <PauseRoundedIcon />
      </IconButton>
      <IconButton
        aria-label="Frenar cronómetro"
        onClick={() => stop({ id: entry.task.id, title: entry.task.title })}
        disabled={busy}
        sx={iconSx}
      >
        <StopRoundedIcon />
      </IconButton>
    </Box>
  );
}
