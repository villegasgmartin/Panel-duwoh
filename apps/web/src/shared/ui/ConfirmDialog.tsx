import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { dialogPaperMargins } from './AppDialog';
import { getDialogPaperSx, getSoftBackground } from './styles';

const IRREVERSIBLE = 'Esta acción no se puede deshacer.';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text?: string;
  icon?: ReactNode;
  confirmLabel?: string;
  confirmIcon?: ReactNode;
  previewTitle?: ReactNode;
  previewSubtitle?: ReactNode;
  /** Reemplaza la vista previa (título + subtítulo). */
  preview?: ReactNode;
  /** Muestra "no se puede deshacer" aunque `text` diga otra cosa. */
  irreversible?: boolean;
  busy?: boolean;
  /** `neutral`: confirmación que no destruye nada (botón con el color primario). */
  tone?: 'danger' | 'neutral';
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  text = IRREVERSIBLE,
  icon = <DeleteRoundedIcon />,
  confirmLabel = 'Eliminar',
  confirmIcon = <DeleteRoundedIcon />,
  previewTitle,
  previewSubtitle,
  preview,
  irreversible = confirmLabel === 'Eliminar',
  busy = false,
  tone = 'danger',
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const error = tone === 'danger' ? theme.palette.error.main : theme.palette.primary.main;
  const dark = theme.palette.mode === 'dark';

  return (
    <Dialog
      open={open}
      {...(busy ? {} : { onClose })}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: {
            ...getDialogPaperSx(theme),
            ...dialogPaperMargins,
            overflow: 'hidden',
          },
        },
      }}
    >
      <DialogContent sx={{ px: 3, pt: 3.5, pb: 1, textAlign: 'center' }}>
        <Box
          sx={{
            mx: 'auto',
            width: 44,
            height: 44,
            borderRadius: '12px',
            display: 'grid',
            placeItems: 'center',
            color: error,
            bgcolor: alpha(error, dark ? 0.14 : 0.08),
            '& svg': { fontSize: 22 },
          }}
        >
          {icon}
        </Box>

        <Typography
          component="h2"
          sx={{
            mt: 2,
            color: theme.palette.app.text,
            fontSize: '1.0625rem',
            fontWeight: 500,
          }}
        >
          {title}
        </Typography>
        <Typography
          sx={{
            mt: 0.6,
            mx: 'auto',
            maxWidth: 320,
            color: theme.palette.app.secondary,
            fontSize: '0.86rem',
            fontWeight: 500,
            lineHeight: 1.5,
          }}
        >
          {text}
        </Typography>

        {(preview ?? previewTitle) && (
          <Box
            sx={{
              mt: 2,
              px: 1.5,
              py: 1.25,
              borderRadius: '14px',
              backgroundColor: getSoftBackground(theme),
              border: `1px solid ${theme.palette.app.borderSoft}`,
            }}
          >
            {preview ?? (
              <>
                <Typography
                  sx={{
                    color: theme.palette.app.text,
                    fontSize: '0.9rem',
                    fontWeight: 500,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {previewTitle}
                </Typography>
                {previewSubtitle && (
                  <Typography
                    sx={{
                      mt: 0.25,
                      color: theme.palette.app.secondary,
                      fontWeight: 500,
                      fontSize: '0.78rem',
                    }}
                  >
                    {previewSubtitle}
                  </Typography>
                )}
              </>
            )}
          </Box>
        )}

        {irreversible && text !== IRREVERSIBLE && (
          <Typography sx={{ mt: 1.5, fontSize: '0.74rem', fontWeight: 500, color: error }}>
            {IRREVERSIBLE}
          </Typography>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, pt: 2, gap: 1 }}>
        <Button
          fullWidth
          onClick={onClose}
          disabled={busy}
          sx={{
            minHeight: 42,
            borderRadius: '12px',
            fontWeight: 500,
            color: theme.palette.app.text,
            bgcolor: getSoftBackground(theme),
            border: `1px solid ${theme.palette.app.borderSoft}`,
            '&:hover': { bgcolor: theme.palette.app.surfaceSoft },
          }}
        >
          Cancelar
        </Button>
        <Button
          fullWidth
          variant="contained"
          color={tone === 'danger' ? 'error' : 'primary'}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : confirmIcon}
          onClick={onConfirm}
          disabled={busy}
          sx={{
            minHeight: 40,
            borderRadius: '10px',
            fontWeight: 500,
            ...(tone === 'danger' && {
              color: '#fff',
              backgroundColor: '#DC2626',
              '&:hover': { backgroundColor: '#C81E1E' },
              '&.Mui-disabled': { color: '#fff', opacity: 0.7 },
            }),
          }}
        >
          {busy ? 'Procesando…' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
