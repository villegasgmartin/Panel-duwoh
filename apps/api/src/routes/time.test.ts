import type {
  TaskListResponse,
  TaskTimeResponse,
  TimeEntryResponse,
  TimeReportResponse,
  TimerResponse,
} from '@duwoh/shared';
import { eq, isNull } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { HOUR, MINUTE } from '../lib/tokens.js';
import { useTestDb } from '../../test/helpers.js';
import { cookiesOf, login } from '../../test/auth-helpers.js';
import {
  client,
  insertClient,
  insertProject,
  insertTask,
  setupTeam,
  type TestClient,
} from '../../test/resource-helpers.js';
import { timeEntries } from '../db/schema/index.js';

const database = useTestDb();
const db = () => database.db;

const entry = (res: { json: () => unknown }) => (res.json() as TimeEntryResponse).entry;
const timer = async (as: { get: (u: string) => Promise<{ json: () => unknown }> }) =>
  ((await as.get('/timer')).json() as TimerResponse).entry;

/** Brenda es miembro de "SEO" (tareas A y B). Aure es responsable externo de B. El reloj arranca el 9/12 a las 9:00 (AR). */
async function scenario() {
  const team = await setupTeam(db());
  const sol = await insertClient(db(), { name: 'Sol' });
  const project = await insertProject(db(), {
    name: 'SEO',
    clientId: sol.id,
    members: [team.users.brenda.id],
  });
  const a = await insertTask(db(), {
    projectId: project.id,
    createdBy: team.users.martin.id,
    title: 'A',
  });
  const b = await insertTask(db(), {
    projectId: project.id,
    createdBy: team.users.martin.id,
    title: 'B',
    assigneeId: team.users.aure.id,
  });
  return { ...team, client: sol, project, a, b };
}

const iso = (date: Date) => date.toISOString();

/**
 * Adelanta el reloj y vuelve a iniciar las sesiones: el token de acceso dura poco y estos tests
 * avanzan horas. Si alguien quedó desactivado, conserva su sesión vieja (que ya no sirve).
 */
async function advance(s: Awaited<ReturnType<typeof scenario>>, ms: number) {
  s.time.advance(ms);
  const again = async (email: string, current: TestClient) => {
    const res = await login(s.app, email);
    return res.statusCode === 200 ? client(s.app, cookiesOf(res)) : current;
  };
  s.admin = await again('martin@duwoh.test', s.admin);
  s.brenda = await again('brenda@duwoh.test', s.brenda);
  s.aure = await again('aure@duwoh.test', s.aure);
}

describe('cronómetro', () => {
  it('play, pausa y el total de la tarea (con el que corre incluido)', async () => {
    const s = await scenario();
    expect(await timer(s.brenda)).toBeNull();
    const started = entry(await s.brenda.post(`/tasks/${s.a.id}/timer/start`));
    expect(started).toMatchObject({
      task: { id: s.a.id, title: 'A' },
      endedAt: null,
      source: 'timer',
    });
    await advance(s, 30 * MINUTE);
    expect(await timer(s.brenda)).toMatchObject({ id: started.id, seconds: 1800 });

    const tasks = (
      await s.brenda.get(`/projects/${s.project.id}/tasks`)
    ).json() as TaskListResponse;
    expect(tasks.tasks.find((t) => t.id === s.a.id)?.trackedSeconds).toBe(1800);

    const paused = entry(await s.brenda.post('/timer/pause'));
    expect(paused).toMatchObject({ id: started.id, seconds: 1800 });
    expect(paused.endedAt).not.toBeNull();
    expect(await timer(s.brenda)).toBeNull();
    const again = await s.brenda.post('/timer/pause');
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ error: { code: 'NO_RUNNING_TIMER' } });
  });

  it('play en otra tarea cierra la anterior; en la misma no cambia nada', async () => {
    const s = await scenario();
    const first = entry(await s.brenda.post(`/tasks/${s.a.id}/timer/start`));
    await advance(s, 10 * MINUTE);
    expect(entry(await s.brenda.post(`/tasks/${s.a.id}/timer/start`)).id).toBe(first.id);
    const second = entry(await s.brenda.post(`/tasks/${s.b.id}/timer/start`));
    expect(second.id).not.toBe(first.id);
    const rows = await db().select().from(timeEntries).where(eq(timeEntries.id, first.id));
    expect(rows[0]?.endedAt?.toISOString()).toBe(second.startedAt);
  });

  it('dos plays a la vez dejan un solo cronómetro corriendo', async () => {
    const s = await scenario();
    const results = await Promise.all([
      s.brenda.post(`/tasks/${s.a.id}/timer/start`),
      s.brenda.post(`/tasks/${s.b.id}/timer/start`),
      s.brenda.post(`/tasks/${s.a.id}/timer/start`),
    ]);
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const running = await db().select().from(timeEntries).where(isNull(timeEntries.endedAt));
    expect(running).toHaveLength(1);
  });

  it('permisos: responsable externo sí; member ajeno 404; archivado 403', async () => {
    const s = await scenario();
    expect((await s.aure.post(`/tasks/${s.b.id}/timer/start`)).statusCode).toBe(200);
    expect((await s.aure.post(`/tasks/${s.a.id}/timer/start`)).statusCode).toBe(404);
    expect((await s.aure.get(`/tasks/${s.a.id}/time-entries`)).statusCode).toBe(404);
    await s.admin.patch(`/projects/${s.project.id}`, { archived: true });
    expect((await s.admin.post(`/tasks/${s.a.id}/timer/start`)).statusCode).toBe(403);
  });

  it('archivar el proyecto o desactivar a la persona corta el cronómetro', async () => {
    const s = await scenario();
    await s.brenda.post(`/tasks/${s.a.id}/timer/start`);
    await s.aure.post(`/tasks/${s.b.id}/timer/start`);
    await advance(s, HOUR);
    await s.admin.patch(`/users/${s.users.aure.id}`, { isActive: false });
    await advance(s, HOUR);
    await s.admin.patch(`/projects/${s.project.id}`, { archived: true });
    const rows = await db().select().from(timeEntries);
    const ofUser = (id: string) => rows.find((row) => row.userId === id);
    expect(ofUser(s.users.aure.id)?.endedAt?.getTime()).toBe(s.time.clock().getTime() - HOUR);
    expect(ofUser(s.users.brenda.id)?.endedAt?.getTime()).toBe(s.time.clock().getTime());
  });

  it('si pierde acceso a la tarea, /timer lo cierra y conserva lo registrado', async () => {
    const s = await scenario();
    await s.aure.post(`/tasks/${s.b.id}/timer/start`);
    await advance(s, 20 * MINUTE);
    await s.admin.patch(`/tasks/${s.b.id}`, { assigneeId: null });
    expect(await timer(s.aure)).toBeNull();
    const rows = await db().select().from(timeEntries);
    expect(rows[0]?.endedAt).not.toBeNull();
  });
});

describe('registros a mano', () => {
  it('crea un registro y valida rango, futuro, 16 h y solapamiento', async () => {
    const s = await scenario();
    const now = s.time.clock();
    const post = (startedAt: Date, endedAt: Date) =>
      s.brenda.post(`/tasks/${s.a.id}/time-entries`, {
        startedAt: iso(startedAt),
        endedAt: iso(endedAt),
        note: 'Reunión',
      });
    const ok = await post(new Date(now.getTime() - 2 * HOUR), new Date(now.getTime() - HOUR));
    expect(ok.statusCode).toBe(201);
    expect(entry(ok)).toMatchObject({ source: 'manual', seconds: 3600, note: 'Reunión' });

    expect(
      (await post(new Date(now.getTime() - HOUR), new Date(now.getTime() - 2 * HOUR))).statusCode,
    ).toBe(400);
    expect(
      (await post(new Date(now.getTime() - HOUR), new Date(now.getTime() + HOUR))).statusCode,
    ).toBe(400);
    expect(
      (await post(new Date(now.getTime() - 20 * HOUR), new Date(now.getTime() - 3 * HOUR)))
        .statusCode,
    ).toBe(400);
    const overlap = await post(
      new Date(now.getTime() - 90 * MINUTE),
      new Date(now.getTime() - 30 * MINUTE),
    );
    expect(overlap.statusCode).toBe(409);
    expect(overlap.json()).toMatchObject({ error: { code: 'TIME_ENTRY_OVERLAP' } });

    // Tampoco puede pisar el cronómetro que corre.
    await s.brenda.post(`/tasks/${s.b.id}/timer/start`);
    await advance(s, 30 * MINUTE);
    const later = s.time.clock();
    expect(
      (await post(new Date(later.getTime() - 20 * MINUTE), new Date(later.getTime() - 10 * MINUTE)))
        .statusCode,
    ).toBe(409);
  });

  it('cada uno corrige los suyos; el admin, los de todos; el que corre no se edita', async () => {
    const s = await scenario();
    const now = s.time.clock();
    const mine = entry(
      await s.brenda.post(`/tasks/${s.a.id}/time-entries`, {
        startedAt: iso(new Date(now.getTime() - 2 * HOUR)),
        endedAt: iso(new Date(now.getTime() - HOUR)),
      }),
    );
    const aures = entry(await s.aure.post(`/tasks/${s.b.id}/timer/start`));

    expect((await s.brenda.patch(`/time-entries/${aures.id}`, { note: 'x' })).statusCode).toBe(404);
    expect((await s.brenda.del(`/time-entries/${aures.id}`)).statusCode).toBe(404);
    const running = await s.aure.patch(`/time-entries/${aures.id}`, { note: 'x' });
    expect(running.json()).toMatchObject({ error: { code: 'TIMER_RUNNING' } });

    const edited = await s.admin.patch(`/time-entries/${mine.id}`, {
      endedAt: iso(new Date(now.getTime() - 30 * MINUTE)),
      note: 'Corregido',
    });
    expect(entry(edited)).toMatchObject({
      seconds: 5400,
      note: 'Corregido',
      user: { id: s.users.brenda.id },
    });
    expect((await s.brenda.del(`/time-entries/${mine.id}`)).statusCode).toBe(204);
  });

  it('el detalle de la tarea: total para todos, desglose completo solo para admin', async () => {
    const s = await scenario();
    await s.aure.post(`/tasks/${s.b.id}/timer/start`);
    await s.brenda.post(`/tasks/${s.b.id}/timer/start`);
    await advance(s, HOUR);
    await s.aure.post('/timer/pause');
    await advance(s, HOUR);

    const asAdmin = (await s.admin.get(`/tasks/${s.b.id}/time-entries`)).json() as TaskTimeResponse;
    expect(asAdmin.totalSeconds).toBe(3 * 3600);
    expect(asAdmin.byUser.map((line) => [line.user.name, line.seconds])).toEqual([
      ['Brenda', 7200],
      ['Aure', 3600],
    ]);
    const asAure = (await s.aure.get(`/tasks/${s.b.id}/time-entries`)).json() as TaskTimeResponse;
    expect(asAure.totalSeconds).toBe(3 * 3600);
    expect(asAure.entries.every((e) => e.user.id === s.users.aure.id)).toBe(true);
    expect(asAure.byUser).toHaveLength(1);
  });
});

describe('reporte de tiempo', () => {
  it('agrupa por proyecto, persona, tarea y día, y recorta lo que cruza el rango', async () => {
    const s = await scenario();
    const other = await insertProject(db(), { name: 'Web', members: [s.users.brenda.id] });
    const c = await insertTask(db(), {
      projectId: other.id,
      createdBy: s.users.martin.id,
      title: 'C',
    });
    const add = (as: typeof s.brenda, taskId: string, start: string, end: string) =>
      as.post(`/tasks/${taskId}/time-entries`, { startedAt: start, endedAt: end });
    // Reloj: 9/12 12:00 UTC (9:00 en Argentina).
    expect(
      (await add(s.brenda, s.a.id, '2026-12-08T10:00:00-03:00', '2026-12-08T12:00:00-03:00'))
        .statusCode,
    ).toBe(201);
    expect(
      (await add(s.brenda, c.id, '2026-12-08T14:00:00-03:00', '2026-12-08T15:00:00-03:00'))
        .statusCode,
    ).toBe(201);
    expect(
      (await add(s.aure, s.b.id, '2026-12-07T23:00:00-03:00', '2026-12-08T01:00:00-03:00'))
        .statusCode,
    ).toBe(201);

    const report = async (query: string) =>
      (await s.admin.get(`/time-report?${query}`)).json() as TimeReportResponse;

    const byProject = await report('from=2026-12-08&to=2026-12-08');
    // El de Aure cruza la medianoche: solo cuenta 1 h del 8.
    expect(byProject.totalSeconds).toBe(4 * 3600);
    expect(byProject.groups.map((g) => [g.label, g.seconds])).toEqual([
      ['SEO', 3 * 3600],
      ['Web', 3600],
    ]);
    expect(byProject.entryCount).toBe(3);

    const byUser = await report('from=2026-12-07&to=2026-12-08&groupBy=user');
    expect(byUser.groups.map((g) => [g.label, g.seconds])).toEqual([
      ['Brenda', 3 * 3600],
      ['Aure', 2 * 3600],
    ]);
    const byDay = await report('from=2026-12-07&to=2026-12-08&groupBy=day');
    expect(byDay.groups.map((g) => [g.key, g.seconds])).toEqual([
      ['2026-12-07', 2 * 3600],
      ['2026-12-08', 3 * 3600],
    ]);
    const filtered = await report(
      `from=2026-12-08&to=2026-12-08&clientId=${s.client.id}&groupBy=task`,
    );
    expect(filtered.groups.map((g) => g.label)).toEqual(['A · SEO', 'B · SEO']);
  });

  it('sin fechas: los últimos 30 días; fechas invertidas: 400', async () => {
    const s = await scenario();
    const res = (await s.admin.get('/time-report')).json() as TimeReportResponse;
    expect(res).toMatchObject({
      from: '2026-11-10',
      to: '2026-12-09',
      totalSeconds: 0,
      groups: [],
    });
    expect((await s.admin.get('/time-report?from=2026-12-09&to=2026-12-01')).statusCode).toBe(400);
  });
});
