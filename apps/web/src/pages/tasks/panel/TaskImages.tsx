import type { Attachment, Task } from '@duwoh/shared';
import { Box, LinearProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { ApiRequestError } from '../../../api/client';
import { deleteAttachment, listTaskAttachments, uploadImage } from '../../../api/attachments';
import { useSession } from '../../../session/useSession';
import { useApiData } from '../../../shared/hooks/useApiData';
import { ConfirmDialog, SectionLabel } from '../../../shared/ui';
import { AttachButton } from './AttachButton';
import { ImageGallery } from './ImageGallery';

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiRequestError ? err.message : fallback;

/** Imágenes de la tarea (no las de comentarios): galería, subir y borrar. */
export function TaskImages({
  task,
  uploads,
  canWrite,
  onError,
  onChanged,
}: {
  task: Task;
  uploads: boolean;
  canWrite: boolean;
  onError: (message: string) => void;
  onChanged: () => void;
}) {
  const theme = useTheme();
  const { user } = useSession();
  const images = useApiData(() => listTaskAttachments(task.id), `images:${task.id}`);
  const [uploading, setUploading] = useState(0);
  const [deleting, setDeleting] = useState<Attachment | null>(null);
  const [busy, setBusy] = useState(false);
  const list = images.data ?? [];

  const upload = async (files: File[]) => {
    setUploading(files.length);
    for (const file of files) {
      try {
        const image = await uploadImage(task.id, file);
        images.setData((prev) => [...(prev ?? []), image]);
        onChanged();
      } catch (err) {
        onError(messageOf(err, `No se pudo subir "${file.name}".`));
      }
      setUploading((n) => n - 1);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteAttachment(deleting.id);
      images.setData((prev) => prev?.filter((image) => image.id !== deleting.id));
      onChanged();
      setDeleting(null);
    } catch (err) {
      onError(messageOf(err, 'No se pudo borrar la imagen.'));
    } finally {
      setBusy(false);
    }
  };

  if (!uploads && list.length === 0) return null;
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <SectionLabel title="Imágenes" />
        {uploads && canWrite && (
          <AttachButton onFiles={(files) => void upload(files)} disabled={uploading > 0} />
        )}
      </Box>
      {uploading > 0 && (
        <LinearProgress sx={{ mb: 1, borderRadius: 2 }} aria-label="Subiendo imágenes" />
      )}
      {list.length === 0 ? (
        <Typography sx={{ fontSize: '0.8125rem', color: theme.palette.app.muted }}>
          Sin imágenes. También podés pegarlas en un comentario.
        </Typography>
      ) : (
        <ImageGallery
          images={list}
          canDelete={(image) => user?.role === 'admin' || image.uploadedBy?.id === user?.id}
          onDelete={setDeleting}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Borrar imagen"
        text="Se borra también de Cloudinary. No se puede deshacer."
        confirmLabel="Borrar"
        irreversible
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </Box>
  );
}
