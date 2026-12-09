import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { project, task } from '../../test/fixtures';
import { fakeSession, renderWithProviders, userWith } from '../../test/render';
import { TaskDialog } from './TaskDialog';

vi.mock('../../api/tasks', () => ({
  createTask: () => Promise.resolve(task()),
  updateTask: () => Promise.resolve(task()),
}));

function renderDialog(canSetVisibility: boolean) {
  const item = task();
  renderWithProviders(
    <TaskDialog
      target={{ task: item }}
      projects={[project({ id: item.project.id })]}
      team={[]}
      canSetVisibility={() => canSetVisibility}
      onClose={() => {}}
      onSaved={() => {}}
    />,
    { session: fakeSession({ user: userWith('member') }) },
  );
}

describe('diálogo de tarea', () => {
  it('"Visible para el cliente" no aparece para el responsable externo', () => {
    renderDialog(false);
    expect(screen.getByLabelText(/Título/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Visible para el cliente/)).not.toBeInTheDocument();
  });

  it('aparece para un miembro del proyecto', () => {
    renderDialog(true);
    expect(screen.getByLabelText(/Visible para el cliente/)).toBeInTheDocument();
  });
});
