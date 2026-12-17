import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Typography,
  type Breakpoint,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { FormEvent, ReactNode } from 'react';
import { Stack } from './Stack';
import { getDialogPaperSx, getSoftBackground } from './styles';

const padX = { xs: 2, md: 2.75 };

export const dialogPaperMargins = {
  m: { xs: 1.5, sm: 2 },
  maxHeight: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 32px)' },
};

export function CloseButton({
  onClick,
  disabled = false,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <IconButton
      onClick={onClick}
      disabled={disabled}
      aria-label="Cerrar"
      sx={{
        position: 'absolute',
        top: 14,
        right: 14,
        width: 34,
        height: 34,
        borderRadius: '11px',
        color: theme.palette.app.secondary,
        backgroundColor: getSoftBackground(theme),
        border: `1px solid ${theme.palette.app.borderSoft}`,
        '&:hover': {
          color: theme.palette.primary.main,
          backgroundColor: theme.palette.app.primarySoft,
        },
      }}
    >
      <CloseRoundedIcon sx={{ fontSize: 19 }} />
    </IconButton>
  );
}

export interface AppDialogProps {
  open: boolean;
  onClose: () => void;
  /** Bloquea el cierre (mientras se guarda). */
  locked?: boolean;
  maxWidth?: Breakpoint;
  icon?: ReactNode;
  iconColor?: string;
  /** Reemplaza el encabezado por uno propio. */
  header?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  /** Si está, el diálogo es un `<form>`. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  contentSx?: SxProps<Theme>;
}

export function AppDialog({
  open,
  onClose,
  locked = false,
  maxWidth = 'sm',
  icon,
  iconColor,
  header,
  title,
  subtitle,
  children,
  actions,
  onSubmit,
  contentSx,
}: AppDialogProps) {
  const theme = useTheme();

  const body = (
    <>
      <DialogTitle
        component="div"
        sx={{ position: 'relative', px: padX, pt: 2.25, pb: 1.9, pr: 7 }}
      >
        {header ?? (
          <Stack direction="row" alignItems="center" spacing={1.4}>
            {icon && (
              <Avatar
                variant="rounded"
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '10px',
                  color: iconColor ?? theme.palette.app.secondary,
                  backgroundColor: theme.palette.app.surfaceSoft,
                  '& svg': { fontSize: 18 },
                }}
              >
                {icon}
              </Avatar>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="h2"
                sx={{
                  color: theme.palette.app.text,
                  fontSize: '1.0625rem',
                  fontWeight: 500,
                  lineHeight: 1.25,
                }}
              >
                {title}
              </Typography>
              {subtitle && (
                <Typography
                  sx={{
                    mt: 0.25,
                    color: theme.palette.app.secondary,
                    fontSize: '0.8125rem',
                  }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>
          </Stack>
        )}
        <CloseButton onClick={onClose} disabled={locked} />
      </DialogTitle>

      <Divider sx={{ borderColor: theme.palette.app.borderSoft }} />
      <DialogContent
        sx={[{ px: padX, py: 2.25 }, ...(Array.isArray(contentSx) ? contentSx : [contentSx])]}
      >
        {children}
      </DialogContent>

      {actions && (
        <>
          <Divider sx={{ borderColor: theme.palette.app.borderSoft }} />
          <DialogActions
            sx={{ px: padX, py: 1.6, gap: 1, backgroundColor: getSoftBackground(theme) }}
          >
            {actions}
          </DialogActions>
        </>
      )}
    </>
  );

  return (
    <Dialog
      open={open}
      {...(locked ? {} : { onClose })}
      fullWidth
      maxWidth={maxWidth}
      slotProps={{
        paper: { sx: { ...getDialogPaperSx(theme), overflow: 'hidden', ...dialogPaperMargins } },
      }}
    >
      {onSubmit ? (
        // Columna flex que puede achicarse: así el contenido scrollea y los botones quedan visibles.
        <Box
          component="form"
          onSubmit={onSubmit}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}
        >
          {body}
        </Box>
      ) : (
        body
      )}
    </Dialog>
  );
}

export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <Alert severity="error" sx={{ borderRadius: '14px', fontWeight: 500 }}>
      {message}
    </Alert>
  );
}

export interface FormDialogProps extends Omit<AppDialogProps, 'actions' | 'locked'> {
  saving: boolean;
  submitLabel: string;
  submitIcon?: ReactNode;
  submitDisabled?: boolean;
  error?: string | null;
}

export function FormDialog({
  saving,
  submitLabel,
  submitIcon,
  submitDisabled = false,
  error,
  onClose,
  children,
  ...props
}: FormDialogProps) {
  return (
    <AppDialog
      {...props}
      onClose={onClose}
      locked={saving}
      actions={
        <>
          <Button
            onClick={onClose}
            disabled={saving}
            sx={{
              minHeight: 40,
              px: 1.8,
              borderRadius: '10px',
              fontWeight: 500,
              color: 'text.secondary',
            }}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving || submitDisabled}
            startIcon={submitIcon}
            sx={{
              minHeight: 40,
              px: 2.2,
              borderRadius: '10px',
              fontWeight: 500,
              boxShadow: 'none',
            }}
          >
            {saving ? 'Guardando…' : submitLabel}
          </Button>
        </>
      }
    >
      <Stack spacing={2}>
        <FormError message={error} />
        {children}
      </Stack>
    </AppDialog>
  );
}
