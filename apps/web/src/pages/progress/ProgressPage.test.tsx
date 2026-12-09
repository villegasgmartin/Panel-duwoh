import type { PortalProject } from '@duwoh/shared';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderWithProviders, userWith } from '../../test/render';
import ProgressPage from './ProgressPage';

const api = vi.hoisted(() => ({ projects: [] as PortalProject[] }));
vi.mock('../../api/portal', () => ({ listPortalProjects: () => Promise.resolve(api.projects) }));

const client = fakeSession({ user: userWith('client') });

describe('Avance', () => {
  beforeEach(() => {
    api.projects = [];
  });

  it('la barra muestra percent tal cual (sin redondear para arriba)', async () => {
    api.projects = [
      {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Web Sol',
        type: 'web',
        status: 'activo',
        color: '#2E1941',
        logoUrl: null,
        progress: { completed: 199, total: 200, percent: 99 },
        nextDueDate: '2026-12-20',
      },
    ];
    renderWithProviders(<ProgressPage />, { route: '/avance', session: client });
    expect(await screen.findByText('99%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance de Web Sol' })).toHaveAttribute(
      'aria-valuenow',
      '99',
    );
    expect(screen.getByText('199 de 200 tareas completas')).toBeInTheDocument();
  });

  it('sin proyectos muestra el estado vacío', async () => {
    renderWithProviders(<ProgressPage />, { route: '/avance', session: client });
    expect(await screen.findByText('Todavía no tenés proyectos para seguir')).toBeInTheDocument();
  });
});
