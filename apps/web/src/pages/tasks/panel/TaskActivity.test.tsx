import type { ActivityItem } from '@duwoh/shared';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderWithProviders, userWith } from '../../../test/render';
import type * as AttachmentsApi from '../../../api/attachments';
import { TaskActivity, describeEvent } from './TaskActivity';

const TASK = '00000000-0000-4000-8000-0000000000aa';
const member = userWith('member');
const other = { id: '00000000-0000-4000-8000-0000000000cc', name: 'Aure' };

const api = vi.hoisted(() => ({
  items: [] as ActivityItem[],
  created: [] as string[],
  uploaded: [] as { name: string; commentId: string | undefined }[],
}));
vi.mock('../../../api/comments', () => ({
  listActivity: () => Promise.resolve(api.items),
  createComment: (_task: string, body: string) => {
    api.created.push(body);
    return Promise.resolve({ id: 'nuevo' });
  },
  updateComment: () => Promise.resolve({}),
  deleteComment: () => Promise.resolve(),
}));
vi.mock('../../../api/attachments', async (importOriginal) => ({
  ...(await importOriginal<typeof AttachmentsApi>()),
  uploadImage: (_task: string, file: File, commentId?: string) => {
    api.uploaded.push({ name: file.name, commentId });
    return Promise.resolve({});
  },
}));

const comment = (id: string, author: { id: string; name: string }, body: string): ActivityItem => ({
  kind: 'comment',
  id,
  taskId: TASK,
  author,
  body,
  createdAt: '2026-12-09T12:00:00.000Z',
  editedAt: null,
  attachments: [],
});

function renderActivity({ uploads = true, role = 'member' as 'member' | 'admin' } = {}) {
  const user = role === 'admin' ? userWith('admin') : member;
  return renderWithProviders(
    <TaskActivity
      taskId={TASK}
      uploads={uploads}
      canWrite
      onError={() => {}}
      onChanged={() => {}}
      onDirtyChange={() => {}}
    />,
    { session: fakeSession({ user }) },
  );
}

describe('actividad de la tarea', () => {
  beforeEach(() => {
    api.items = [
      comment('mio', { id: member.id, name: member.name }, 'Mío'),
      comment('ajeno', other, 'Ajeno, mirá https://duwoh.com'),
    ];
    api.created = [];
    api.uploaded = [];
  });

  it('editar solo se ofrece al autor; borrar, al autor o a un admin', async () => {
    renderActivity();
    const menus = await screen.findAllByRole('button', { name: 'Opciones del comentario' });
    expect(menus).toHaveLength(1);
    await userEvent.click(menus[0]!);
    expect(screen.getByRole('menuitem', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Borrar' })).toBeInTheDocument();
  });

  it('un admin puede borrar comentarios ajenos pero no editarlos', async () => {
    renderActivity({ role: 'admin' });
    const menus = await screen.findAllByRole('button', { name: 'Opciones del comentario' });
    expect(menus).toHaveLength(2);
    await userEvent.click(menus[1]!);
    expect(screen.queryByRole('menuitem', { name: 'Editar' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Borrar' })).toBeInTheDocument();
  });

  it('las URLs del texto son links', async () => {
    renderActivity();
    expect(await screen.findByRole('link', { name: 'https://duwoh.com' })).toHaveAttribute(
      'target',
      '_blank',
    );
  });

  it('sin subida configurada, no hay botón de adjuntar', async () => {
    renderActivity({ uploads: false });
    await screen.findByText('Mío');
    expect(screen.queryByRole('button', { name: 'Adjuntar imagen' })).toBeNull();
  });

  it('pegar una imagen la suma al comentario y se sube con él', async () => {
    renderActivity();
    const box = await screen.findByRole('textbox', { name: 'Comentario' });
    await userEvent.type(box, 'Captura del error');
    const image = new File(['x'], 'captura.png', { type: 'image/png' });
    fireEvent.paste(box, { clipboardData: { files: [image] } });
    expect(await screen.findByRole('button', { name: 'Quitar imagen' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enviar comentario' }));
    await vi.waitFor(() =>
      expect(api.uploaded).toEqual([{ name: 'captura.png', commentId: 'nuevo' }]),
    );
    expect(api.created).toEqual(['Captura del error']);
  });

  it('describe los eventos', () => {
    const base = { kind: 'event' as const, id: 'e', actor: other, createdAt: '', from: null };
    expect(describeEvent({ ...base, type: 'status', to: 'pendiente' })).toBe(
      'Aure la movió a Pendiente',
    );
    expect(describeEvent({ ...base, type: 'assignee', to: 'Brenda' })).toBe(
      'Aure se la asignó a Brenda',
    );
    expect(describeEvent({ ...base, type: 'created', to: 'en_progreso' })).toBe(
      'Aure creó la tarea',
    );
  });
});
