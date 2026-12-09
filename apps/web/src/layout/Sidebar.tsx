import type { Role } from '@duwoh/shared';
import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { NavLink, useLocation } from 'react-router-dom';
import { isSectionActive, sectionsFor } from '../app/sections';
import { BrandLogo } from './BrandLogo';
import { vClamp } from './layoutStyles';

export function Sidebar({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const theme = useTheme();
  const { pathname } = useLocation();
  const dark = theme.palette.mode === 'dark';

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        color: theme.palette.app.text,
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          position: 'relative',
          display: 'grid',
          placeItems: 'center',
          px: 2.5,
          py: vClamp(16, 3, 28),
          borderBottom: `1px solid ${theme.palette.app.borderSoft}`,
          overflow: 'hidden',
          '&::before': {
            content: '""',
            position: 'absolute',
            width: '85%',
            height: '75%',
            borderRadius: '50%',
            background: `radial-gradient(closest-side, ${alpha(theme.palette.app.accent, dark ? 0.16 : 0.22)}, transparent)`,
            filter: 'blur(6px)',
          },
        }}
      >
        <BrandLogo sx={{ position: 'relative', width: vClamp(120, 18, 168) }} />
        <Typography
          sx={{
            position: 'relative',
            mt: 0.8,
            fontSize: '0.7rem',
            fontWeight: 800,
            letterSpacing: 2,
            textTransform: 'uppercase',
            color: theme.palette.app.secondary,
          }}
        >
          Panel
        </Typography>
      </Box>

      <Box
        component="nav"
        aria-label="Secciones"
        sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: vClamp(8, 1.6, 16) }}
      >
        <List disablePadding>
          {sectionsFor(role).map((item) => {
            const active = isSectionActive(item.path, pathname);
            return (
              <ListItemButton
                key={item.path}
                component={NavLink}
                to={item.path}
                end={item.path === '/'}
                onClick={onNavigate}
                selected={active}
                sx={{
                  position: 'relative',
                  mb: 0.4,
                  px: 1.4,
                  py: 0,
                  minHeight: vClamp(38, 5.4, 44),
                  borderRadius: '12px',
                  color: active ? theme.palette.primary.main : theme.palette.app.text,
                  transition: 'background-color 0.18s ease, color 0.18s ease',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: -12,
                    top: '22%',
                    bottom: '22%',
                    width: 4,
                    borderRadius: '0 4px 4px 0',
                    backgroundColor: theme.palette.app.accent,
                    opacity: active ? 1 : 0,
                    transition: 'opacity 0.18s ease',
                  },
                  '&:hover': { backgroundColor: theme.palette.app.surfaceSoft },
                  '&.Mui-selected, &.Mui-selected:hover': {
                    backgroundColor: theme.palette.app.primarySoft,
                  },
                  '&:hover .nav-icon': { color: theme.palette.primary.main },
                }}
              >
                <ListItemIcon
                  className="nav-icon"
                  sx={{
                    minWidth: 36,
                    color: active ? theme.palette.primary.main : theme.palette.app.secondary,
                    transition: 'color 0.18s ease',
                    '& svg': { fontSize: 21 },
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  sx={{ my: 0 }}
                  primary={item.title}
                  slotProps={{
                    primary: {
                      noWrap: true,
                      sx: { fontWeight: active ? 800 : 600, fontSize: '0.92rem' },
                    },
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      </Box>
    </Box>
  );
}
