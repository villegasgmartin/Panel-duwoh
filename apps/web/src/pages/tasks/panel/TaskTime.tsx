import AddRoundedIcon from '@mui/icons-material/AddRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import type { Task, TimeEntry } from '@duwoh/shared';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { getTaskTime } from '../../../api/time';
import { useSession } from '../../../session/useSession';
import { useApiData } from '../../../shared/hooks/useApiData';
import { SectionLabel } from '../../../shared/ui';
import { formatClock, formatHours } from '../../../shared/utils/duration';
import { MONO_FONT } from '../../../theme/palette';
import { useElapsed, useTimer } from '../../../timer/useTimer';
import { TimeEntryDialog } from '../../time/TimeEntryDialog';
import { TimeEntryList } from '../../time/TimeEntryList';

interface TaskTimeProps {
  task: Task;
  canWrite: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
}

/** Cronómetro de la tarea, su total, los registros (los míos; el admin, todos) y la carga manual. */
export function TaskTime({ task, canWrite, onChanged, onError }: TaskTimeProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const timer = useTimer();
  // La clave incluye `version`: con play, pausa o stop (acá, en la tarjeta o en el header) se vuelve a pedir.
  const time = useApiData(() => getTaskTime(task.id), `time:${task.id}:${timer.version}`);
  const [editing, setEditing] = useState<TimeEntry | 'new' | null>(null);
  const running = timer.entry?.task.id === task.id ? timer.entry : null;
  const elapsed = useElapsed(running);
  const { reload } = time;

  const changed = () => {
    reload();
    onChanged();
  };
  const data = time.data;
  // El total que mandó la API incluye el tramo que corre hasta ese momento: se suma lo que pasó después.
  const counted = running ? (data?.entries.find((e) => e.id === running.id)?.seconds ?? 0) : 0;
  const total = (data?.totalSeconds ?? 0) + (running ? Math.max(0, elapsed - counted) : 0);
  const button = { bgcolor: app.surfaceSoft, '&:hover': { bgcolor: app.borderSoft } };

  return (
    <Box>
      <SectionLabel title="Tiempo" />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
        {canWrite &&
          (running ? (
            <Tooltip title="Pausar">
              <IconButton
                aria-label="Pausar cronómetro"
                onClick={timer.pause}
                disabled={timer.busy}
                sx={button}
              >
                <PauseRoundedIcon />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip title="Iniciar cronómetro">
              <IconButton
                aria-label="Iniciar cronómetro"
                onClick={() => timer.start(task)}
                disabled={timer.busy}
                sx={{ ...button, color: app.accent }}
              >
                <PlayArrowRoundedIcon />
              </IconButton>
            </Tooltip>
          ))}
        {canWrite && (
          <Tooltip title="Frenar y completar">
            <IconButton
              aria-label="Frenar cronómetro"
              onClick={() => timer.stop(task)}
              disabled={timer.busy || !running}
              sx={button}
            >
              <StopRoundedIcon />
            </IconButton>
          </Tooltip>
        )}
        <Box sx={{ ml: 1 }}>
          <Typography
            sx={{
              fontFamily: MONO_FONT,
              fontSize: '1.125rem',
              color: running ? app.accent : app.text,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {running ? formatClock(elapsed) : formatHours(total)}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: app.muted }}>
            {running ? `Total ${formatHours(total)}` : 'Total de la tarea'}
          </Typography>
        </Box>
        {canWrite && (
          <Button
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => setEditing('new')}
            sx={{ ml: 'auto', color: 'text.secondary' }}
          >
            Agregar a mano
          </Button>
        )}
      </Box>

      {data && isAdmin && data.byUser.length > 1 && (
        <Box
          component="ul"
          aria-label="Tiempo por persona"
          sx={{ m: 0, mt: 1.5, p: 0, listStyle: 'none' }}
        >
          {data.byUser.map((line) => (
            <Box
              component="li"
              key={line.user.id}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.8125rem',
                color: app.secondary,
                py: 0.25,
              }}
            >
              <span>{line.user.name}</span>
              <Box component="span" sx={{ fontFamily: MONO_FONT, color: app.text }}>
                {formatHours(line.seconds)}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      {data && data.entries.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <TimeEntryList
            entries={data.entries}
            showUser={isAdmin}
            showTask={false}
            onEdit={canWrite ? setEditing : undefined}
            onDeleted={changed}
            onError={onError}
          />
        </Box>
      )}

      {editing && (
        <TimeEntryDialog
          {...(editing === 'new' ? { taskId: task.id } : { entry: editing })}
          onClose={() => setEditing(null)}
          onSaved={changed}
        />
      )}
    </Box>
  );
}
