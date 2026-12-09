import { isStaffRole } from '@duwoh/shared';
import { Box, Drawer } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Fragment, Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { FullScreenLoader } from '../app/guards';
import { useSession } from '../session/useSession';
import { AppHeader } from './AppHeader';
import { DRAWER_WIDTH, HEADER_HEIGHT, px, vClamp } from './layoutStyles';
import { TimerProvider } from '../timer/TimerProvider';
import { Sidebar } from './Sidebar';

/** Marco del panel: menú lateral (solo equipo), barra superior y la sección actual. */
export function AppLayout() {
  const theme = useTheme();
  const { user } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!user) return null;

  const withNav = isStaffRole(user.role);
  // El cronómetro es del equipo: el cliente no lo tiene.
  const Wrapper = withNav ? TimerProvider : Fragment;
  const paperSx = {
    width: px(DRAWER_WIDTH),
    boxSizing: 'border-box',
    border: 'none',
    borderRight: `1px solid ${theme.palette.app.borderSoft}`,
    backgroundColor: theme.palette.app.surface,
  } as const;

  return (
    <Wrapper>
      <Box
        sx={{
          display: 'flex',
          minHeight: '100vh',
          backgroundColor: theme.palette.app.background,
          color: theme.palette.app.text,
        }}
      >
        <AppHeader withNav={withNav} onOpenNav={() => setMobileOpen(true)} />

        {withNav && (
          <Box
            component="nav"
            aria-label="Menú principal"
            sx={{
              width: px(DRAWER_WIDTH),
              flexShrink: { md: 0 },
              display: { xs: 'none', md: 'block' },
            }}
          >
            <Drawer variant="permanent" open sx={{ '& .MuiDrawer-paper': paperSx }}>
              <Sidebar role={user.role} />
            </Drawer>
          </Box>
        )}
        {withNav && (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: 'block', md: 'none' },
              '& .MuiDrawer-paper': { ...paperSx, width: 280 },
            }}
          >
            <Sidebar role={user.role} onNavigate={() => setMobileOpen(false)} />
          </Drawer>
        )}

        <Box
          component="main"
          sx={{ flexGrow: 1, pt: px(HEADER_HEIGHT), minHeight: '100vh', minWidth: 0 }}
        >
          <Box
            sx={{
              px: { xs: 2, sm: 2.5, md: 3, lg: 4 },
              py: { xs: 2, sm: 2.5, md: vClamp(18, 3.2, 32) },
              maxWidth: 1600,
              mx: 'auto',
            }}
          >
            <Suspense fallback={<FullScreenLoader fullScreen={false} />}>
              <Outlet />
            </Suspense>
          </Box>
        </Box>
      </Box>
    </Wrapper>
  );
}
