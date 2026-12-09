import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { COMMENT_MAX_LENGTH } from '@duwoh/shared';
import { Box, IconButton, InputBase, Tooltip } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useEffect, useRef, useState } from 'react';
import { imageProblem } from '../../../api/attachments';
import { AttachButton, pastedImages } from './AttachButton';

interface CommentComposerProps {
  uploads: boolean;
  disabled: boolean;
  /** Manda el comentario con sus imágenes. Devuelve si salió bien (para limpiar la caja). */
  onSend: (body: string, files: File[]) => Promise<boolean>;
  onError: (message: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}

/** Caja de comentario: Cmd/Ctrl+Enter envía; se pueden adjuntar o pegar imágenes. */
export function CommentComposer({
  uploads,
  disabled,
  onSend,
  onError,
  onDirtyChange,
}: CommentComposerProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const [body, setBody] = useState('');
  /** Imágenes elegidas con su vista previa (URL local, se libera al quitarlas). */
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [sending, setSending] = useState(false);
  const dirty = body.trim() !== '' || files.length > 0;
  const latest = useRef(files);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => {
    latest.current = files;
  }, [files]);
  // Al cerrar el panel se liberan las vistas previas que quedaron.
  useEffect(() => () => latest.current.forEach(({ url }) => URL.revokeObjectURL(url)), []);

  const clear = (keep: (index: number) => boolean) =>
    setFiles((prev) =>
      prev.filter((item, i) => {
        if (!keep(i)) URL.revokeObjectURL(item.url);
        return keep(i);
      }),
    );

  const add = (picked: File[]) => {
    const ok: File[] = [];
    for (const file of picked) {
      const problem = imageProblem(file);
      if (problem) onError(problem);
      else ok.push(file);
    }
    if (ok.length > 0) {
      setFiles((prev) => [
        ...prev,
        ...ok.map((file) => ({ file, url: URL.createObjectURL(file) })),
      ]);
    }
  };

  const send = async () => {
    if (!body.trim() || sending) return;
    setSending(true);
    if (
      await onSend(
        body,
        files.map((item) => item.file),
      )
    ) {
      setBody('');
      clear(() => false);
    }
    setSending(false);
  };

  return (
    <Box
      sx={{
        border: `1px solid ${app.borderSoft}`,
        borderRadius: '10px',
        bgcolor: app.surface,
        '&:focus-within': { borderColor: app.outline },
      }}
    >
      <InputBase
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void send();
          }
        }}
        onPaste={(e) => {
          if (!uploads) return;
          const images = pastedImages(e.clipboardData);
          if (images.length > 0) {
            e.preventDefault();
            add(images);
          }
        }}
        placeholder="Escribí un comentario"
        multiline
        minRows={2}
        maxRows={10}
        fullWidth
        disabled={disabled || sending}
        inputProps={{ 'aria-label': 'Comentario', maxLength: COMMENT_MAX_LENGTH }}
        sx={{ px: 1.5, pt: 1.25, fontSize: '0.875rem' }}
      />
      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, px: 1.5, pt: 1 }}>
          {files.map(({ url }, i) => (
            <Box key={url} sx={{ position: 'relative' }}>
              <Box
                component="img"
                src={url}
                alt=""
                sx={{
                  width: 56,
                  height: 56,
                  objectFit: 'cover',
                  borderRadius: '6px',
                  border: `1px solid ${app.borderSoft}`,
                }}
              />
              <IconButton
                aria-label="Quitar imagen"
                size="small"
                onClick={() => clear((j) => j !== i)}
                sx={{
                  position: 'absolute',
                  top: -8,
                  right: -8,
                  width: 20,
                  height: 20,
                  bgcolor: app.surfaceSoft,
                  '& svg': { fontSize: 14 },
                }}
              >
                <CloseRoundedIcon />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', px: 1, py: 0.5 }}>
        {uploads && <AttachButton compact onFiles={add} disabled={disabled || sending} />}
        <Tooltip title="Enviar (⌘/Ctrl + Enter)">
          <span style={{ marginLeft: 'auto' }}>
            <IconButton
              aria-label="Enviar comentario"
              onClick={() => void send()}
              disabled={disabled || sending || !body.trim()}
              size="small"
              sx={{ color: app.accent }}
            >
              <SendRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
    </Box>
  );
}
