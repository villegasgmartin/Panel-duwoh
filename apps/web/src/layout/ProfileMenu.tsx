import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { ROLE_LABELS } from '@duwoh/shared';
import {
  Avatar,
  Box,
  ButtonBase,
  Divider,
  ListItemIcon,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../session/useSession';
import { ConfirmDialog, getMenuPaperSx, Toast, useToast } from '../shared/ui';
import { initialsOf } from '../shared/utils/format';
import { ChangePasswordDialog } from './ChangePasswordDialog';

/** Avatar con iniciales → nombre, rol, cambiar contraseña y cerrar sesión. */
export function ProfileMenu() {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user, logout } = useSession();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { toast, showToast, closeToast } = useToast();
  if (!user) return null;

  const confirmLogout = async () => {
    setLeaving(true);
    try {
      await logout();
    } finally {
      setLeaving(false);
      navigate('/login', { replace: true });
    }
  };

  return (
    <>
      <ButtonBase
        aria-label="Abrir menú de perfil"
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ borderRadius: '50%' }}
      >
        <Avatar
          sx={{
            width: 40,
            height: 40,
            bgcolor: theme.palette.primary.main,
            color: theme.palette.primary.contrastText,
            fontWeight: 900,
            fontSize: '0.88rem',
            boxShadow: `0 0 0 2px ${theme.palette.app.surface}, 0 0 0 3.5px ${alpha(theme.palette.app.accent, 0.7)}`,
          }}
        >
          {initialsOf(user.name)}
        </Avatar>
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: { sx: { ...getMenuPaperSx(theme), minWidth: 240, maxHeight: 'none' } },
        }}
      >
        <Box sx={{ px: 1.5, py: 1 }}>
          <Typography sx={{ fontWeight: 850, color: theme.palette.app.text }}>
            {user.name}
          </Typography>
          <Typography
            sx={{
              fontSize: '0.8rem',
              color: theme.palette.app.secondary,
              overflowWrap: 'anywhere',
            }}
          >
            {user.email}
          </Typography>
          <Typography
            sx={{
              mt: 0.4,
              fontSize: '0.74rem',
              fontWeight: 800,
              color: theme.palette.app.muted,
              textTransform: 'uppercase',
              letterSpacing: 0.6,
            }}
          >
            {ROLE_LABELS[user.role]}
          </Typography>
        </Box>
        <Divider sx={{ my: 0.6 }} />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setPasswordOpen(true);
          }}
        >
          <ListItemIcon>
            <LockResetRoundedIcon fontSize="small" />
          </ListItemIcon>
          Cambiar contraseña
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setLogoutOpen(true);
          }}
        >
          <ListItemIcon>
            <LogoutRoundedIcon fontSize="small" />
          </ListItemIcon>
          Cerrar sesión
        </MenuItem>
      </Menu>

      <ChangePasswordDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        onChanged={() => showToast('Contraseña actualizada. Cerramos tus otras sesiones.')}
      />

      <ConfirmDialog
        open={logoutOpen}
        title="Cerrar sesión"
        text="¿Seguro que querés salir del Panel Duwoh?"
        icon={<LogoutRoundedIcon />}
        confirmLabel="Salir"
        confirmIcon={<LogoutRoundedIcon />}
        busy={leaving}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => void confirmLogout()}
      />

      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
