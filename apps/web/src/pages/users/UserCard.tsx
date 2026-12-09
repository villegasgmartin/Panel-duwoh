import EditRoundedIcon from '@mui/icons-material/EditRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import ForwardToInboxRoundedIcon from '@mui/icons-material/ForwardToInboxRounded';
import { ROLE_LABELS, type AdminUser } from '@duwoh/shared';
import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconAction, RowAvatar, TintChip } from '../../shared/ui';
import { initialsOf } from '../../shared/utils/format';
import { MONO_FONT } from '../../theme/palette';
import { USER_STATE_LABELS, userState } from './userUtils';

interface UserCardProps {
  user: AdminUser;
  isSelf: boolean;
  onEdit: () => void;
  onProjects: () => void;
  onResend: () => void;
}

/** Columnas: persona, rol, estado, proyectos, acciones. */
const COLUMNS = 'minmax(0, 1fr) 88px 96px 96px 104px';

export function UserCard({ user, isSelf, onEdit, onProjects, onResend }: UserCardProps) {
  const theme = useTheme();
  const { app } = theme.palette;
  const state = userState(user);
  const stateColor = { active: app.success, pending: app.warning, inactive: app.paused }[state];

  return (
    <Box
      component="li"
      sx={{
        px: { xs: 2, md: 2.5 },
        py: 1.5,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr auto', md: COLUMNS },
        alignItems: 'center',
        columnGap: 2,
        rowGap: 1,
        opacity: state === 'inactive' ? 0.6 : 1,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <RowAvatar text={initialsOf(user.name)} />
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: '0.9375rem', fontWeight: 500, color: app.text }}>
            {user.name}
            {isSelf && (
              <Typography
                component="span"
                sx={{ ml: 0.75, fontSize: '0.8125rem', color: app.muted }}
              >
                (vos)
              </Typography>
            )}
          </Typography>
          <Typography noWrap sx={{ fontSize: '0.8125rem', color: app.secondary, mt: 0.25 }}>
            {user.email}
          </Typography>
        </Box>
      </Box>

      <Typography
        noWrap
        sx={{ display: { xs: 'none', md: 'block' }, fontSize: '0.8125rem', color: app.secondary }}
      >
        {ROLE_LABELS[user.role]}
      </Typography>
      <Box sx={{ display: { xs: 'none', md: 'block' } }}>
        <TintChip label={USER_STATE_LABELS[state]} color={stateColor} />
      </Box>
      <Typography
        noWrap
        sx={{
          display: { xs: 'none', md: 'block' },
          fontFamily: MONO_FONT,
          fontSize: '0.75rem',
          color: app.muted,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {user.projects.length === 1 ? '1 proyecto' : `${user.projects.length} proyectos`}
      </Typography>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
        {state === 'pending' && (
          <IconAction title="Reenviar invitación" color={app.warning} onClick={onResend}>
            <ForwardToInboxRoundedIcon />
          </IconAction>
        )}
        <IconAction title="Proyectos" onClick={onProjects}>
          <FolderSharedRoundedIcon />
        </IconAction>
        <IconAction title="Editar" onClick={onEdit}>
          <EditRoundedIcon />
        </IconAction>
      </Box>
    </Box>
  );
}
