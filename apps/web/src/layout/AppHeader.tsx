import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { AppBar, Box, IconButton, Toolbar, Tooltip } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useSession } from '../session/useSession';
import { Stack } from '../shared/ui';
import { useThemeMode } from '../theme/useThemeMode';
import { BrandLogo } from './BrandLogo';
import { Greeting, HeaderClock } from './Greeting';
import { DRAWER_WIDTH, HEADER_HEIGHT, px, softIconButtonSx } from './layoutStyles';
import { ProfileMenu } from './ProfileMenu';

/** Barra superior. `withNav`: hay menú lateral (equipo); sin él (cliente) ocupa todo el ancho. */
export function AppHeader({ withNav, onOpenNav }: { withNav: boolean; onOpenNav: () => void }) {
  const theme = useTheme();
  const { isDark, toggleThemeMode } = useThemeMode();
  const { user } = useSession();

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        width: withNav
          ? { md: `calc(100% - ${DRAWER_WIDTH.md}px)`, lg: `calc(100% - ${DRAWER_WIDTH.lg}px)` }
          : '100%',
        ml: withNav ? px(DRAWER_WIDTH) : 0,
        backgroundColor: alpha(theme.palette.app.background, isDark ? 0.78 : 0.82),
        backdropFilter: 'saturate(180%) blur(14px)',
        color: theme.palette.app.text,
        borderBottom: `1px solid ${theme.palette.app.borderSoft}`,
      }}
    >
      <Toolbar
        disableGutters
        sx={{
          minHeight: {
            xs: `${HEADER_HEIGHT.xs}px !important`,
            md: `${HEADER_HEIGHT.md}px !important`,
          },
          px: { xs: 1.5, sm: 2.5, md: 3.5 },
          gap: 1.5,
        }}
      >
        {withNav && (
          <IconButton
            aria-label="Abrir menú"
            onClick={onOpenNav}
            sx={{ ...softIconButtonSx(theme), display: { md: 'none' } }}
          >
            <MenuRoundedIcon />
          </IconButton>
        )}
        <Box sx={{ display: withNav ? { xs: 'block', md: 'none' } : 'block' }}>
          <BrandLogo sx={{ width: { xs: 92, sm: 108 } }} />
        </Box>

        {user && (
          <Box
            sx={{
              display: withNav ? 'block' : { xs: 'none', sm: 'block' },
              minWidth: 0,
              ml: withNav ? 0 : 1,
            }}
          >
            <Greeting name={user.name} />
          </Box>
        )}

        <Stack direction="row" alignItems="center" spacing={1} sx={{ ml: 'auto' }}>
          <HeaderClock />
          <Tooltip title={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'} arrow>
            <IconButton
              onClick={toggleThemeMode}
              aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              sx={{
                ...softIconButtonSx(theme),
                '& svg': { transition: 'transform 0.4s ease' },
                '&:hover svg': { transform: 'rotate(25deg)' },
              }}
            >
              {isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
            </IconButton>
          </Tooltip>
          <ProfileMenu />
        </Stack>
      </Toolbar>
    </AppBar>
  );
}
