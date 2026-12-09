import type { Role } from '@duwoh/shared';
import { Box, CircularProgress } from '@mui/material';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSession } from '../session/useSession';
import { homeFor } from './sections';

export function FullScreenLoader({ fullScreen = true }: { fullScreen?: boolean }) {
  return (
    <Box sx={{ minHeight: fullScreen ? '100vh' : 240, display: 'grid', placeItems: 'center' }}>
      <CircularProgress aria-label="Cargando" />
    </Box>
  );
}

/** Solo con sesión. Sin sesión va al login y recuerda a dónde quería ir. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />;
  return children ?? <Outlet />;
}

/** Solo para los roles indicados; el resto vuelve a su inicio. (Ocultar no es seguridad: la API decide.) */
export function RequireRole({ roles, children }: { roles: readonly Role[]; children?: ReactNode }) {
  const { user } = useSession();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children ?? <Outlet />;
}

/** Pantallas de login y recupero: con sesión no tienen sentido, se va al inicio. */
export function PublicOnly({ children }: { children?: ReactNode }) {
  const { status, user } = useSession();
  if (status === 'loading') return <FullScreenLoader />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return children ?? <Outlet />;
}
