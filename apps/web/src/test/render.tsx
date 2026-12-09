import type { PublicUser, Role } from '@duwoh/shared';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { SessionContext, type SessionValue } from '../session/useSession';
import { ThemeModeProvider } from '../theme/ThemeModeProvider';

export const userWith = (role: Role): PublicUser => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: `${role}@duwoh.test`,
  name: 'Ana Pérez',
  role,
});

export function fakeSession(overrides: Partial<SessionValue> = {}): SessionValue {
  const user = overrides.user ?? null;
  return {
    status: user ? 'authenticated' : 'anonymous',
    user,
    expired: false,
    login: vi.fn<SessionValue['login']>(),
    logout: vi.fn<SessionValue['logout']>().mockResolvedValue(undefined),
    ...overrides,
  };
}

/** Muestra la ruta actual para poder afirmar redirecciones. */
export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

export function renderWithProviders(
  ui: ReactElement,
  { session = fakeSession(), route = '/' }: { session?: SessionValue; route?: string } = {},
) {
  return render(
    <ThemeModeProvider>
      <SessionContext.Provider value={session}>
        <MemoryRouter initialEntries={[route]}>
          {ui}
          <Routes>
            <Route path="*" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </SessionContext.Provider>
    </ThemeModeProvider>,
  );
}
