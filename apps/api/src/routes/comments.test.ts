import type {
  ActivityResponse,
  AttachmentResponse,
  CommentResponse,
  TaskResponse,
  UploadSignatureResponse,
} from '@duwoh/shared';
import { describe, expect, it, vi } from 'vitest';
import { createUser, login, cookiesOf } from '../../test/auth-helpers.js';
import { useTestDb } from '../../test/helpers.js';
import { client, insertProject, insertTask, setupTeam } from '../../test/resource-helpers.js';
import { cloudinarySignature, createCloudinary } from '../lib/cloudinary.js';
import { taskFolder } from './attachments.js';

const database = useTestDb();
const db = () => database.db;

const SECRET = 'secreto-de-cloudinary-de-tests';

/** Cloudinary falso: firma con el secreto de tests y registra los borrados. */
function fakeImages(fail = false) {
  const destroyed: string[] = [];
  const fetchFn = vi.fn<typeof fetch>(async (_url, init) => {
    const body = init?.body;
    if (body instanceof URLSearchParams) destroyed.push(String(body.get('public_id')));
    return new Response('{}', { status: fail ? 500 : 200 });
  });
  const images = createCloudinary({ cloudName: 'duwoh', apiKey: 'k', apiSecret: SECRET }, fetchFn);
  return { images, destroyed };
}

/** Lo que devolvería Cloudinary después de una subida firmada. */
function uploaded(taskId: string, name: string, overrides: Record<string, unknown> = {}) {
  const publicId = `${taskFolder(taskId)}/${name}`;
  return {
    publicId,
    version: 1700000000,
    signature: cloudinarySignature({ public_id: publicId, version: 1700000000 }, SECRET),
    width: 1200,
    height: 800,
    bytes: 250_000,
    format: 'png',
    ...overrides,
  };
}

/**
 * Brenda es miembro de "SEO". Aure no es miembro, pero es responsable de una tarea (responsable
 * externo). Carla es cliente invitada al proyecto.
 */
async function scenario(images = fakeImages()) {
  const team = await setupTeam(db(), { images: images.images });
  const project = await insertProject(db(), { name: 'SEO', members: [team.users.brenda.id] });
  const task = await insertTask(db(), { projectId: project.id, createdBy: team.users.martin.id });
  const external = await insertTask(db(), {
    projectId: project.id,
    createdBy: team.users.martin.id,
    assigneeId: team.users.aure.id,
  });
  const carla = await createUser(db(), {
    email: 'carla@cliente.test',
    name: 'Carla',
    role: 'client',
  });
  await team.admin.put(`/projects/${project.id}/viewers`, { userIds: [carla.id] });
  await team.admin.patch(`/tasks/${task.id}`, { visibleToClient: true });
  const asCarla = client(team.app, cookiesOf(await login(team.app, 'carla@cliente.test')));
  return { ...team, project, task, external, asCarla, destroyed: images.destroyed };
}

const comment = (res: { json: () => unknown }) => (res.json() as CommentResponse).comment;
const activity = async (as: { get: (u: string) => Promise<{ json: () => unknown }> }, id: string) =>
  ((await as.get(`/tasks/${id}/comments`)).json() as ActivityResponse).items;

describe('comentarios', () => {
  it('el equipo comenta y lee; el autor y el texto los pone la API', async () => {
    const s = await scenario();
    const res = await s.brenda.post(`/tasks/${s.task.id}/comments`, {
      body: '  Revisé la home.\nFalta el logo  ',
      authorId: s.users.martin.id,
    });
    expect(res.statusCode).toBe(201);
    expect(comment(res)).toMatchObject({
      kind: 'comment',
      body: 'Revisé la home.\nFalta el logo',
      author: { id: s.users.brenda.id, name: 'Brenda' },
      editedAt: null,
      attachments: [],
    });
    const items = await activity(s.admin, s.task.id);
    expect(items.filter((item) => item.kind === 'comment')).toHaveLength(1);
    const task = (await s.admin.get(`/projects/${s.project.id}/tasks`)).json() as {
      tasks: TaskResponse['task'][];
    };
    expect(task.tasks.find((t) => t.id === s.task.id)?.commentCount).toBe(1);
  });

  it('el responsable externo comenta su tarea; un member ajeno recibe 404', async () => {
    const s = await scenario();
    expect(
      (await s.aure.post(`/tasks/${s.external.id}/comments`, { body: 'Listo' })).statusCode,
    ).toBe(201);
    expect((await s.aure.post(`/tasks/${s.task.id}/comments`, { body: 'x' })).statusCode).toBe(404);
    expect((await s.aure.get(`/tasks/${s.task.id}/comments`)).statusCode).toBe(404);
  });

  it('un cliente no ve ni escribe comentarios, aunque la tarea sea visible para él', async () => {
    const s = await scenario();
    await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: 'Interno' });
    expect((await s.asCarla.get(`/tasks/${s.task.id}/comments`)).statusCode).toBe(403);
    expect((await s.asCarla.post(`/tasks/${s.task.id}/comments`, { body: 'x' })).statusCode).toBe(
      403,
    );
    const portal = await s.asCarla.get(`/portal/projects/${s.project.id}`);
    expect(JSON.stringify(portal.json())).not.toContain('Interno');
  });

  it('valida el texto: vacío o de más de 5000 caracteres da 400', async () => {
    const s = await scenario();
    expect((await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: '   ' })).statusCode).toBe(
      400,
    );
    const long = 'a'.repeat(5001);
    expect((await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: long })).statusCode).toBe(
      400,
    );
  });

  it('solo el autor edita; el autor o un admin borran', async () => {
    const s = await scenario();
    const created = comment(await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: 'Uno' }));
    expect((await s.admin.patch(`/comments/${created.id}`, { body: 'Admin' })).statusCode).toBe(
      403,
    );
    const edited = await s.brenda.patch(`/comments/${created.id}`, { body: 'Uno, corregido' });
    expect(comment(edited)).toMatchObject({ body: 'Uno, corregido' });
    expect(comment(edited).editedAt).not.toBeNull();

    const other = comment(
      await s.admin.post(`/tasks/${s.task.id}/comments`, { body: 'Del admin' }),
    );
    expect((await s.brenda.del(`/comments/${other.id}`)).statusCode).toBe(403);
    expect((await s.admin.del(`/comments/${created.id}`)).statusCode).toBe(204);
    expect((await s.aure.del(`/comments/${other.id}`)).statusCode).toBe(404);
  });

  it('en un proyecto archivado no se comenta (403), pero el admin lo sigue leyendo', async () => {
    const s = await scenario();
    await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: 'Antes' });
    await s.admin.patch(`/projects/${s.project.id}`, { archived: true });
    expect((await s.admin.post(`/tasks/${s.task.id}/comments`, { body: 'x' })).statusCode).toBe(
      403,
    );
    expect(await activity(s.admin, s.task.id)).toHaveLength(1);
  });
});

describe('actividad de la tarea', () => {
  it('registra creación, cambio de estado (PATCH y orden) y de responsable', async () => {
    const s = await scenario();
    const created = (
      (
        await s.brenda.post(`/projects/${s.project.id}/tasks`, { title: 'Nueva' })
      ).json() as TaskResponse
    ).task;
    await s.brenda.patch(`/tasks/${created.id}`, {
      status: 'pendiente',
      assigneeId: s.users.aure.id,
    });
    await s.brenda.patch('/tasks/order', {
      items: [{ id: created.id, status: 'completada', position: 1 }],
    });
    // Reordenar dentro de la misma columna no es un evento.
    await s.brenda.patch('/tasks/order', {
      items: [{ id: created.id, status: 'completada', position: 5 }],
    });
    // Mandar el mismo responsable tampoco.
    await s.brenda.patch(`/tasks/${created.id}`, { assigneeId: s.users.aure.id });

    const events = (await activity(s.brenda, created.id)).filter((item) => item.kind === 'event');
    expect(events.map((e) => [e.type, e.from, e.to])).toEqual([
      ['created', null, 'en_progreso'],
      ['status', 'en_progreso', 'pendiente'],
      ['assignee', null, 'Aure'],
      ['status', 'pendiente', 'completada'],
    ]);
    expect(events[0]).toMatchObject({ actor: { id: s.users.brenda.id, name: 'Brenda' } });
  });
});

describe('imágenes', () => {
  it('sin Cloudinary, la subida está apagada (503) y /features lo dice', async () => {
    const team = await setupTeam(db());
    const project = await insertProject(db(), { members: [team.users.brenda.id] });
    const task = await insertTask(db(), { projectId: project.id, createdBy: team.users.martin.id });
    expect((await team.brenda.get('/features')).json()).toEqual({ uploads: false });
    const res = await team.brenda.post(`/tasks/${task.id}/attachments/signature`);
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ error: { code: 'UPLOADS_DISABLED' } });
  });

  it('firma la subida para la carpeta de la tarea, sin exponer el secreto', async () => {
    const s = await scenario();
    expect((await s.brenda.get('/features')).json()).toEqual({ uploads: true });
    const res = await s.brenda.post(`/tasks/${s.task.id}/attachments/signature`);
    expect(res.statusCode).toBe(200);
    const signed = res.json() as UploadSignatureResponse;
    expect(signed).toMatchObject({ cloudName: 'duwoh', folder: taskFolder(s.task.id) });
    expect(res.body).not.toContain(SECRET);
    expect((await s.aure.post(`/tasks/${s.task.id}/attachments/signature`)).statusCode).toBe(404);
  });

  it('registra la imagen verificada y arma la URL en la API', async () => {
    const s = await scenario();
    const res = await s.brenda.post(`/tasks/${s.task.id}/attachments`, {
      ...uploaded(s.task.id, 'home'),
      url: 'https://malicioso.test/x.png',
    });
    expect(res.statusCode).toBe(201);
    const { attachment } = res.json() as AttachmentResponse;
    expect(attachment).toMatchObject({
      url: `https://res.cloudinary.com/duwoh/image/upload/v1700000000/${taskFolder(s.task.id)}/home.png`,
      uploadedBy: { id: s.users.brenda.id },
      commentId: null,
    });
    expect(attachment.thumbnailUrl).toContain('/c_limit,w_400');
    const list = await s.brenda.get(`/tasks/${s.task.id}/attachments`);
    expect((list.json() as { attachments: unknown[] }).attachments).toHaveLength(1);
  });

  it('rechaza firmas falsas, carpetas ajenas, formatos y tamaños no permitidos', async () => {
    const s = await scenario();
    const post = (body: unknown) => s.brenda.post(`/tasks/${s.task.id}/attachments`, body);
    expect((await post(uploaded(s.task.id, 'a', { signature: 'f'.repeat(40) }))).statusCode).toBe(
      400,
    );
    expect((await post(uploaded(s.external.id, 'a'))).statusCode).toBe(400);
    expect((await post(uploaded(s.task.id, 'a', { format: 'svg' }))).statusCode).toBe(400);
    expect((await post(uploaded(s.task.id, 'a', { bytes: 11 * 1024 * 1024 }))).statusCode).toBe(
      400,
    );
    const ok = uploaded(s.task.id, 'a');
    expect((await post(ok)).statusCode).toBe(201);
    expect((await post(ok)).statusCode).toBe(400);
  });

  it('respeta el límite de 20 imágenes por tarea', async () => {
    const s = await scenario();
    for (let i = 0; i < 20; i++) {
      const res = await s.brenda.post(
        `/tasks/${s.task.id}/attachments`,
        uploaded(s.task.id, `f${i}`),
      );
      expect(res.statusCode).toBe(201);
    }
    const res = await s.brenda.post(`/tasks/${s.task.id}/attachments`, uploaded(s.task.id, 'f20'));
    expect(res.json()).toMatchObject({ error: { code: 'ATTACHMENT_LIMIT' } });
    expect((await s.brenda.post(`/tasks/${s.task.id}/attachments/signature`)).statusCode).toBe(409);
  });

  it('imagen de un comentario: tiene que ser de la misma tarea y del mismo autor', async () => {
    const s = await scenario();
    const mine = comment(await s.brenda.post(`/tasks/${s.task.id}/comments`, { body: 'Mirá' }));
    const other = comment(await s.aure.post(`/tasks/${s.external.id}/comments`, { body: 'x' }));
    const post = (body: unknown) => s.brenda.post(`/tasks/${s.task.id}/attachments`, body);
    expect((await post(uploaded(s.task.id, 'b', { commentId: other.id }))).statusCode).toBe(400);
    expect(
      (
        await s.admin.post(
          `/tasks/${s.task.id}/attachments`,
          uploaded(s.task.id, 'c', { commentId: mine.id }),
        )
      ).statusCode,
    ).toBe(400);
    expect((await post(uploaded(s.task.id, 'a', { commentId: mine.id }))).statusCode).toBe(201);

    const items = await activity(s.brenda, s.task.id);
    const withImage = items.find((item) => item.kind === 'comment' && item.id === mine.id);
    expect(withImage && 'attachments' in withImage && withImage.attachments).toHaveLength(1);
    // Las del comentario no aparecen en la galería de la tarea.
    const list = await s.brenda.get(`/tasks/${s.task.id}/attachments`);
    expect((list.json() as { attachments: unknown[] }).attachments).toHaveLength(0);

    // Al borrar el comentario se borra su imagen, también en Cloudinary.
    expect((await s.brenda.del(`/comments/${mine.id}`)).statusCode).toBe(204);
    await s.app.background.idle();
    expect(s.destroyed).toEqual([`${taskFolder(s.task.id)}/a`]);
  });

  it('borra quien la subió o un admin; también al borrar la tarea', async () => {
    const s = await scenario();
    const a = (
      (
        await s.brenda.post(`/tasks/${s.task.id}/attachments`, uploaded(s.task.id, 'a'))
      ).json() as AttachmentResponse
    ).attachment;
    await s.admin.post(`/tasks/${s.task.id}/attachments`, uploaded(s.task.id, 'b'));
    const b = (
      (await s.admin.get(`/tasks/${s.task.id}/attachments`)).json() as {
        attachments: AttachmentResponse['attachment'][];
      }
    ).attachments[1];
    expect((await s.brenda.del(`/attachments/${b?.id}`)).statusCode).toBe(403);
    expect((await s.admin.del(`/attachments/${a.id}`)).statusCode).toBe(204);
    expect((await s.admin.del(`/tasks/${s.task.id}`)).statusCode).toBe(204);
    await s.app.background.idle();
    expect(s.destroyed.sort()).toEqual([
      `${taskFolder(s.task.id)}/a`,
      `${taskFolder(s.task.id)}/b`,
    ]);
  });

  it('si Cloudinary falla al borrar, el registro se borra igual', async () => {
    const s = await scenario(fakeImages(true));
    const a = (
      (
        await s.brenda.post(`/tasks/${s.task.id}/attachments`, uploaded(s.task.id, 'a'))
      ).json() as AttachmentResponse
    ).attachment;
    expect((await s.brenda.del(`/attachments/${a.id}`)).statusCode).toBe(204);
    await s.app.background.idle();
    const list = await s.brenda.get(`/tasks/${s.task.id}/attachments`);
    expect((list.json() as { attachments: unknown[] }).attachments).toHaveLength(0);
  });
});
