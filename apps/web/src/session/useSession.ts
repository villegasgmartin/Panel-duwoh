import type { LoginRequest, PublicUser } from '@duwoh/shared';
import { createContext, useContext } from 'react';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionValue {
  status: SessionStatus;
  user: PublicUser | null;
  /** La sesión se cerró sola (venció o se revocó): el login lo avisa. */
  expired: boolean;
  login(credentials: LoginRequest): Promise<PublicUser>;
  logout(): Promise<void>;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession debe usarse dentro de SessionProvider');
  return value;
}
