import type { ActivityItem, Comment, TaskEvent } from '@duwoh/shared';
import { TASK_STATUS_LABELS, taskStatusSchema } from '@duwoh/shared';
import { Box, Skeleton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { uploadImage } from '../../../api/attachments';
import { ApiRequestError } from '../../../api/client';
import { createComment, deleteComment, listActivity, updateComment } from '../../../api/comments';
import { useSession } from '../../../session/useSession';
import { useApiData } from '../../../shared/hooks/useApiData';
import { ConfirmDialog } from '../../../shared/ui';
import { timeAgo } from '../../../shared/utils/duration';
import { CommentComposer } from './CommentComposer';
import { CommentItem } from './CommentItem';

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiRequestError ? err.message : fallback;

const statusLabel = (value: string | null) => {
  const parsed = taskStatusSchema.safeParse(value);
  return parsed.success ? TASK_STATUS_LABELS[parsed.data] : (value ?? '');
};

/** "Brenda movió la tarea a Pendiente". */
export function describeEvent(event: TaskEvent): string {
  const who = event.actor?.name ?? 'Alguien';
  if (event.type === 'created') return `${who} creó la tarea`;
  if (event.type === 'status') return `${who} la movió a ${statusLabel(event.to)}`;
  if (!event.to) return `${who} le quitó el responsable`;
  return `${who} se la asignó a ${event.to}`;
}

interface TaskActivityProps {
  taskId: string;
  uploads: boolean;
  canWrite: boolean;
  onError: (message: string) => void;
  onChanged: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

/** Comentarios y eventos de la tarea, con la caja para comentar abajo. */
export function TaskActivity({
  taskId,
  uploads,
  canWrite,
  onError,
  onChanged,
  onDirtyChange,
}: TaskActivityProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const { user } = useSession();
  const isAdmin = user?.role === 'admin';
  const activity = useApiData(() => listActivity(taskId), `activity:${taskId}`);
  const [now] = useState(() => new Date());
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (body: string, files: File[]) => {
    try {
      const comment = await createComment(taskId, body);
      const failed: string[] = [];
      for (const file of files) {
        try {
          await uploadImage(taskId, file, comment.id);
        } catch (err) {
          failed.push(messageOf(err, `No se pudo subir "${file.name}".`));
        }
      }
      failed.forEach(onError);
      activity.reload();
      onChanged();
      return true;
    } catch (err) {
      onError(messageOf(err, 'No se pudo enviar el comentario.'));
      return false;
    }
  };

  const save = async (comment: Comment, body: string) => {
    try {
      const updated = await updateComment(comment.id, body);
      activity.setData((prev) =>
        prev?.map((item) => (item.kind === 'comment' && item.id === updated.id ? updated : item)),
      );
      return true;
    } catch (err) {
      onError(messageOf(err, 'No se pudo guardar el comentario.'));
      return false;
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteComment(deleting.id);
      activity.setData((prev) => prev?.filter((item) => item.id !== deleting.id));
      onChanged();
      setDeleting(null);
    } catch (err) {
      onError(messageOf(err, 'No se pudo borrar el comentario.'));
    } finally {
      setBusy(false);
    }
  };

  const renderItem = (item: ActivityItem) =>
    item.kind === 'event' ? (
      <Box
        component="li"
        key={item.id}
        sx={{ py: 0.75, pl: 4.75, fontSize: '0.75rem', color: app.muted }}
      >
        {describeEvent(item)} · {timeAgo(item.createdAt, now)}
      </Box>
    ) : (
      <CommentItem
        key={item.id}
        comment={item}
        now={now}
        canEdit={canWrite && item.author?.id === user?.id}
        canDelete={isAdmin || item.author?.id === user?.id}
        onSave={(body) => save(item, body)}
        onDelete={() => setDeleting(item)}
      />
    );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box sx={{ flex: 1, overflowY: 'auto', minHeight: 120 }}>
        {activity.data ? (
          <Box component="ul" aria-label="Actividad" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {activity.data.map(renderItem)}
          </Box>
        ) : activity.error ? (
          <Typography sx={{ fontSize: '0.8125rem', color: app.danger }}>
            {activity.error.message}
          </Typography>
        ) : (
          <Skeleton variant="rounded" height={80} />
        )}
      </Box>
      {canWrite && (
        <Box sx={{ pt: 1.5 }}>
          <CommentComposer
            uploads={uploads}
            disabled={false}
            onSend={send}
            onError={onError}
            onDirtyChange={onDirtyChange}
          />
        </Box>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Borrar comentario"
        text="Se borra con sus imágenes. No se puede deshacer."
        confirmLabel="Borrar"
        irreversible
        previewTitle={deleting?.body.slice(0, 120)}
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </Box>
  );
}
