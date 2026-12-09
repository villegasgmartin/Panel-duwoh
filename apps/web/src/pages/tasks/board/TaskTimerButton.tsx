import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import type { Task } from '@duwoh/shared';
import { Box, IconButton, Tooltip } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { formatClock, formatHours } from '../../../shared/utils/duration';
import { MONO_FONT } from '../../../theme/palette';
import { useElapsed, useTimer } from '../../../timer/useTimer';

/**
 * Play/pausa en la tarjeta y el tiempo registrado. El botón aparece al pasar el mouse (siempre en
 * celular y mientras corre).
 */
export function TaskTimerButton({ task, trackedSeconds }: { task: Task; trackedSeconds: number }) {
  const theme = useTheme();
  const { app } = theme.palette;
  const timer = useTimer();
  const running = timer.entry?.task.id === task.id ? timer.entry : null;
  const elapsed = useElapsed(running);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
      {(running || trackedSeconds > 0) && (
        <Box
          component="span"
          title={running ? 'Cronómetro corriendo' : 'Tiempo registrado'}
          sx={{
            fontFamily: MONO_FONT,
            fontSize: '0.75rem',
            color: running ? app.accent : app.muted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {running ? formatClock(elapsed) : formatHours(trackedSeconds)}
        </Box>
      )}
      <Tooltip title={running ? 'Pausar' : 'Iniciar cronómetro'}>
        <IconButton
          className="task-timer"
          aria-label={running ? `Pausar ${task.title}` : `Iniciar cronómetro en ${task.title}`}
          size="small"
          disabled={timer.busy}
          onClick={(event) => {
            event.stopPropagation();
            if (running) timer.pause();
            else timer.start(task);
          }}
          sx={{
            width: 24,
            height: 24,
            borderRadius: '6px',
            color: running ? app.accent : app.muted,
            opacity: running ? 1 : { xs: 1, md: 0 },
            transition: 'opacity 140ms ease-out',
            '&:focus-visible': { opacity: 1 },
            '& svg': { fontSize: 18 },
          }}
        >
          {running ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
        </IconButton>
      </Tooltip>
    </Box>
  );
}
