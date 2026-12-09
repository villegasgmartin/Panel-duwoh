import type { TimeEntry } from '@duwoh/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { TimerChip } from './TimerChip';
import { TimerProvider } from './TimerProvider';

const running: TimeEntry = {
  id: '00000000-0000-4000-8000-000000000001',
  task: { id: '00000000-0000-4000-8000-000000000002', title: 'Armar la home' },
  project: { id: '00000000-0000-4000-8000-000000000003', name: 'Web Sol', color: '#2E1941' },
  user: { id: '00000000-0000-4000-8000-000000000004', name: 'Brenda' },
  startedAt: new Date(Date.now() - 65_000).toISOString(),
  endedAt: null,
  source: 'timer',
  note: null,
  seconds: 65,
};

const api = vi.hoisted(() => ({
  current: null as TimeEntry | null,
  updates: [] as { id: string; body: unknown }[],
}));
vi.mock('../api/time', () => ({
  getTimer: () => Promise.resolve(api.current),
  startTimer: () => Promise.resolve(api.current),
  pauseTimer: () => {
    const entry = api.current;
    api.current = null;
    return Promise.resolve({ ...entry, endedAt: new Date().toISOString() });
  },
}));
vi.mock('../api/tasks', () => ({
  updateTask: (id: string, body: unknown) => {
    api.updates.push({ id, body });
    return Promise.resolve({});
  },
}));

const renderChip = () =>
  renderWithProviders(
    <TimerProvider>
      <TimerChip />
    </TimerProvider>,
  );

describe('cronómetro', () => {
  beforeEach(() => {
    api.current = running;
    api.updates = [];
  });

  it('el header muestra el cronómetro de GET /timer y lo saca al pausar', async () => {
    renderChip();
    expect(await screen.findByText('Armar la home')).toBeInTheDocument();
    expect(screen.getByText(/^01:0\d$/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pausar cronómetro' }));
    await waitFor(() => expect(screen.queryByText('Armar la home')).not.toBeInTheDocument());
  });

  it('stop pregunta si se completa y solo hace el PATCH si la respuesta es sí', async () => {
    renderChip();
    await userEvent.click(await screen.findByRole('button', { name: 'Frenar cronómetro' }));
    expect(await screen.findByText('¿Marcar la tarea como completada?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(api.updates).toEqual([]);
  });

  it('al confirmar, la tarea pasa a completada', async () => {
    renderChip();
    await userEvent.click(await screen.findByRole('button', { name: 'Frenar cronómetro' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Completar' }));
    await waitFor(() =>
      expect(api.updates).toEqual([{ id: running.task.id, body: { status: 'completada' } }]),
    );
  });

  it('sin cronómetro corriendo, el header no muestra nada', async () => {
    api.current = null;
    renderChip();
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Cronómetro' })).toBeNull());
  });
});
