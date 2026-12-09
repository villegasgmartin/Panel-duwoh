import type { Role } from '@duwoh/shared';
import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { NavLink, useLocation } from 'react-router-dom';
import { isSectionActive, sectionsFor } from '../app/sections';
import { BrandLogo } from './BrandLogo';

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
          display: 'flex',
          alignItems: 'baseline',
          gap: 1,
          px: 3,
          height: { xs: 64, md: 72 },
          alignContent: 'center',
          flexWrap: 'wrap',
        }}
      >
        <BrandLogo sx={{ width: 104 }} />
        <Typography sx={{ fontSize: '0.8125rem', color: theme.palette.app.muted }}>
          Panel
        </Typography>
      </Box>

      <Box
        component="nav"
        aria-label="Secciones"
        sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 1 }}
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
                  mb: 0.25,
                  px: 1.25,
                  py: 0,
                  minHeight: 36,
                  borderRadius: '8px',
                  color: active ? theme.palette.app.text : theme.palette.app.secondary,
                  transition: 'background-color 140ms ease-out, color 140ms ease-out',
                  '&:hover': {
                    backgroundColor: theme.palette.app.surfaceSoft,
                    color: theme.palette.app.text,
                  },
                  '&.Mui-selected, &.Mui-selected:hover': {
                    backgroundColor: theme.palette.app.surfaceSoft,
                    boxShadow: dark
                      ? 'inset 0 1px 0 rgba(255,255,255,0.06)'
                      : `inset 0 0 0 1px ${theme.palette.app.borderSoft}`,
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 28,
                    color: active ? theme.palette.primary.main : theme.palette.app.muted,
                    '& svg': { fontSize: 18 },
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
                      sx: { fontWeight: 500, fontSize: '0.875rem' },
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
