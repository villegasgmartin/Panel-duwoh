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
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const error = theme.palette.error.main;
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
            backgroundImage: `radial-gradient(360px 160px at 50% 0%, ${alpha(error, dark ? 0.16 : 0.08)}, transparent 70%)`,
          },
        },
      }}
    >
      <DialogContent sx={{ px: 3, pt: 3.5, pb: 1, textAlign: 'center' }}>
        <Box
          sx={{
            mx: 'auto',
            width: 56,
            height: 56,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            color: error,
            bgcolor: alpha(error, dark ? 0.18 : 0.1),
            boxShadow: `0 0 0 8px ${alpha(error, dark ? 0.08 : 0.05)}, 0 0 0 16px ${alpha(error, dark ? 0.04 : 0.025)}`,
            '& svg': { fontSize: 26 },
          }}
        >
          {icon}
        </Box>

        <Typography
          component="h2"
          sx={{
            mt: 3,
            color: theme.palette.app.text,
            fontSize: '1.15rem',
            fontWeight: 850,
            letterSpacing: '-0.3px',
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
            fontWeight: 550,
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
                    fontWeight: 750,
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
                      fontWeight: 600,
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
          <Typography sx={{ mt: 1.5, fontSize: '0.74rem', fontWeight: 650, color: error }}>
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
            fontWeight: 750,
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
          color="error"
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : confirmIcon}
          onClick={onConfirm}
          disabled={busy}
          sx={{
            minHeight: 42,
            borderRadius: '12px',
            fontWeight: 800,
            color: '#fff',
            background: 'linear-gradient(180deg, #EF4444 0%, #DC2626 100%)',
            boxShadow: `0 8px 20px ${alpha('#DC2626', dark ? 0.35 : 0.28)}`,
            '&:hover': { background: 'linear-gradient(180deg, #E53E3E 0%, #C81E1E 100%)' },
            '&.Mui-disabled': { color: '#fff', opacity: 0.7 },
          }}
        >
          {busy ? 'Procesando…' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
