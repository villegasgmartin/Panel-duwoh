import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fakeSession, renderWithProviders, userWith } from '../../test/render';
import { project } from '../../test/fixtures';
import { formToUpdate, projectToForm } from './projectForm';
import { ProjectFormDialog } from './ProjectFormDialog';
import ProjectsPage from './ProjectsPage';

vi.mock('../../api/projects', () => ({
  listProjects: () => Promise.resolve([project({ name: 'Web Sol' })]),
  createProject: () => Promise.resolve(project()),
  updateProject: () => Promise.resolve(project()),
}));
vi.mock('../../api/clients', () => ({ listClients: () => Promise.resolve([]) }));

const member = fakeSession({ user: userWith('member') });
const admin = fakeSession({ user: userWith('admin') });

describe('sección Proyectos', () => {
  it('"Mostrar archivados" solo para admin', async () => {
    renderWithProviders(<ProjectsPage />, { route: '/proyectos', session: member });
    expect(await screen.findByText('Web Sol')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mostrar archivados')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nuevo proyecto' })).not.toBeInTheDocument();
  });

  it('un admin ve el interruptor de archivados y el botón de alta', async () => {
    renderWithProviders(<ProjectsPage />, { route: '/proyectos', session: admin });
    expect(await screen.findByLabelText('Mostrar archivados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nuevo proyecto' })).toBeInTheDocument();
  });

  it('un member asignado solo ve los campos que puede editar', () => {
    renderWithProviders(
      <ProjectFormDialog
        project={project()}
        isAdmin={false}
        clients={[]}
        onClose={() => {}}
        onSaved={() => {}}
      />,
      { session: member },
    );
    expect(screen.getByLabelText(/Nombre/)).toBeInTheDocument();
    expect(screen.getByLabelText('Descripción')).toBeInTheDocument();
    expect(screen.queryByLabelText('Cliente')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Logo (URL)')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Archivado/)).not.toBeInTheDocument();
  });

  it('un member manda solo los campos editables que cambió', () => {
    const initial = projectToForm(project({ name: 'Web Sol' }));
    const result = formToUpdate(
      { ...initial, name: 'Web Sol 2', clientId: 'x', logoUrl: 'https://x.test/a.png' },
      initial,
      false,
    );
    expect(result).toEqual({ ok: true, data: { name: 'Web Sol 2' } });
  });
});
