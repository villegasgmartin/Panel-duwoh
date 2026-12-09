import type { LoginRequest, PublicUser } from '@duwoh/shared';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import { api } from '../api/client';
import { SessionContext, type SessionStatus, type SessionValue } from './useSession';

interface State {
  status: SessionStatus;
  user: PublicUser | null;
  expired: boolean;
}

/** Sesión del usuario: al arrancar pregunta `GET /me`; las cookies las maneja el navegador. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', user: null, expired: false });

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then((user) => active && setState({ status: 'authenticated', user, expired: false }))
      .catch(() => active && setState({ status: 'anonymous', user: null, expired: false }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () =>
      api.onSessionExpired(() =>
        // Al arrancar, un 401 solo significa "no hay sesión": no es un vencimiento.
        setState((prev) =>
          prev.status === 'authenticated'
            ? { status: 'anonymous', user: null, expired: true }
            : prev,
        ),
      ),
    [],
  );

  const login = useCallback(async (credentials: LoginRequest) => {
    const user = await authApi.login(credentials);
    setState({ status: 'authenticated', user, expired: false });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setState({ status: 'anonymous', user: null, expired: false });
    }
  }, []);

  const value = useMemo<SessionValue>(() => ({ ...state, login, logout }), [state, login, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
