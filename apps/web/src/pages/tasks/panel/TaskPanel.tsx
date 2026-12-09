import type { Ref, Task } from '@duwoh/shared';
import { Box, Dialog, Divider, Tab, Tabs, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useCallback, useState } from 'react';
import { useUploadsEnabled } from '../../../shared/hooks/useFeatures';
import { CloseButton, ConfirmDialog, StatusDot, getDialogPaperSx } from '../../../shared/ui';
import { TaskActivity } from './TaskActivity';
import { TaskDetails } from './TaskDetails';
import { TaskImages } from './TaskImages';
import { TaskTime } from './TaskTime';

interface TaskPanelProps {
  task: Task;
  team: Ref[];
  /** Admin o miembro: puede marcar visibilidad (el responsable externo, no). */
  canSetVisibility: boolean;
  /** El proyecto no está archivado: se puede comentar, subir y registrar tiempo. */
  canWrite: boolean;
  onClose: () => void;
  onSaved: (task: Task) => void;
  /** Cambiaron comentarios, imágenes o tiempo: el tablero actualiza sus contadores. */
  onChanged: () => void;
  onError: (message: string) => void;
}

/** Panel de una tarea, como en ClickUp: datos, imágenes y tiempo a la izquierda; actividad a la derecha. */
export function TaskPanel({
  task,
  team,
  canSetVisibility,
  canWrite,
  onClose,
  onSaved,
  onChanged,
  onError,
}: TaskPanelProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const uploads = useUploadsEnabled();
  const [tab, setTab] = useState<'details' | 'activity'>('details');
  const [dirty, setDirty] = useState({ details: false, comment: false });
  const [confirmClose, setConfirmClose] = useState(false);
  const setDetailsDirty = useCallback(
    (value: boolean) => setDirty((d) => ({ ...d, details: value })),
    [],
  );
  const setCommentDirty = useCallback(
    (value: boolean) => setDirty((d) => ({ ...d, comment: value })),
    [],
  );

  const requestClose = () => (dirty.details || dirty.comment ? setConfirmClose(true) : onClose());

  const left = (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <TaskDetails
        task={task}
        team={team}
        canSetVisibility={canSetVisibility}
        disabled={!canWrite}
        onSaved={onSaved}
        onDirtyChange={setDetailsDirty}
      />
      <Divider />
      <TaskTime task={task} canWrite={canWrite} onChanged={onChanged} onError={onError} />
      <TaskImages
        task={task}
        uploads={uploads}
        canWrite={canWrite}
        onError={onError}
        onChanged={onChanged}
      />
    </Box>
  );
  const right = (
    <TaskActivity
      taskId={task.id}
      uploads={uploads}
      canWrite={canWrite}
      onError={onError}
      onChanged={onChanged}
      onDirtyChange={setCommentDirty}
    />
  );

  return (
    <Dialog
      open
      onClose={requestClose}
      fullScreen={mobile}
      fullWidth
      maxWidth="lg"
      aria-labelledby="task-panel-title"
      slotProps={{
        paper: {
          sx: {
            ...(!mobile && getDialogPaperSx(theme)),
            height: mobile ? '100%' : 'min(88vh, 900px)',
          },
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          px: { xs: 2, md: 3 },
          pt: 2.5,
          pb: mobile ? 0 : 2,
          borderBottom: `1px solid ${app.borderSoft}`,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
          <StatusDot color={task.project.color} />
          <Typography sx={{ fontSize: '0.8125rem', color: app.secondary }}>
            {task.project.name}
          </Typography>
        </Box>
        <Typography
          id="task-panel-title"
          component="h2"
          sx={{ pr: 6, fontSize: '1.25rem', fontWeight: 500, color: app.text }}
        >
          {task.title}
        </Typography>
        <CloseButton onClick={requestClose} />
        {mobile && (
          <Tabs
            value={tab}
            onChange={(_, value: 'details' | 'activity') => setTab(value)}
            sx={{ mt: 1 }}
          >
            <Tab value="details" label="Detalles" />
            <Tab
              value="activity"
              label={`Actividad${task.commentCount ? ` · ${task.commentCount}` : ''}`}
            />
          </Tabs>
        )}
      </Box>
      {mobile ? (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            p: 2,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ display: tab === 'details' ? 'block' : 'none' }}>{left}</Box>
          <Box
            sx={{
              display: tab === 'activity' ? 'flex' : 'none',
              flex: 1,
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            {right}
          </Box>
        </Box>
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 400px',
          }}
        >
          <Box sx={{ overflowY: 'auto', p: 3 }}>{left}</Box>
          <Box
            sx={{
              minHeight: 0,
              p: 2.5,
              pt: 2,
              borderLeft: `1px solid ${app.borderSoft}`,
              bgcolor: app.surfaceSoft,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Typography
              component="h3"
              sx={{ fontSize: '0.875rem', fontWeight: 500, color: app.text, mb: 0.5 }}
            >
              Actividad
            </Typography>
            {right}
          </Box>
        </Box>
      )}
      <ConfirmDialog
        open={confirmClose}
        title="¿Cerrar sin guardar?"
        text={
          dirty.comment ? 'Hay un comentario sin enviar.' : 'Hay cambios sin guardar en la tarea.'
        }
        confirmLabel="Descartar"
        onClose={() => setConfirmClose(false)}
        onConfirm={onClose}
      />
    </Dialog>
  );
}
