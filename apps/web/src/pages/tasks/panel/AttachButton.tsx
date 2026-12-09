import AddPhotoAlternateRoundedIcon from '@mui/icons-material/AddPhotoAlternateRounded';
import { Button, IconButton, Tooltip } from '@mui/material';
import { useRef } from 'react';
import { IMAGE_ACCEPT } from '../../../api/attachments';

/** Botón para elegir imágenes. `compact`: solo el ícono (caja de comentario). */
export function AttachButton({
  onFiles,
  disabled = false,
  compact = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pick = () => input.current?.click();
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        hidden
        data-testid="attach-input"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      {compact ? (
        <Tooltip title="Adjuntar imagen">
          <span>
            <IconButton
              aria-label="Adjuntar imagen"
              onClick={pick}
              disabled={disabled}
              size="small"
            >
              <AddPhotoAlternateRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      ) : (
        <Button
          size="small"
          startIcon={<AddPhotoAlternateRoundedIcon />}
          onClick={pick}
          disabled={disabled}
          sx={{ color: 'text.secondary' }}
        >
          Adjuntar
        </Button>
      )}
    </>
  );
}

/** Imágenes pegadas con Cmd/Ctrl+V. */
export const pastedImages = (data: DataTransfer) =>
  [...data.files].filter((file) => file.type.startsWith('image/'));
