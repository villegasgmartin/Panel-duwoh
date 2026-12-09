import type { Client, ClientListResponse, ClientResponse, ProjectResponse } from '@duwoh/shared';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../test/helpers.js';
import { insertClient, insertProject, insertTask, setupTeam } from '../../test/resource-helpers.js';

const database = useTestDb();
const db = () => database.db;

const full = (res: { json: () => unknown }) => (res.json() as ClientResponse).client as Client;

describe('clientes', () => {
  it('alta con varios dominios y fichas; el primero queda como principal', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.post('/clients', {
      name: 'Pizzería Don Luis',
      taxId: '20-12345678-6',
      email: 'Luis@Pizzeria.com',
      maintenanceType: 'seo_local',
      responsibleId: team.users.ema.id,
      lastPaymentDate: '2026-11-30',
      domains: [{ domain: 'https://DonLuis.com.ar/' }, { domain: 'donluis.ar' }],
      googleProfiles: [
        { name: 'Sucursal centro', url: 'https://maps.app.goo.gl/abc' },
        { name: 'Sucursal norte', url: 'https://maps.app.goo.gl/def' },
      ],
    });
    expect(res.statusCode).toBe(201);
    const client = full(res);
    expect(client).toMatchObject({
      view: 'full',
      taxId: '20123456786',
      email: 'luis@pizzeria.com',
      status: 'activo',
      maintenanceType: 'seo_local',
      responsible: { id: team.users.ema.id, name: 'Ema' },
      lastPaymentDate: '2026-11-30',
    });
    expect(client.domains.map((d) => [d.domain, d.isPrimary])).toEqual([
      ['donluis.com.ar', true],
      ['donluis.ar', false],
    ]);
    expect(client.googleProfiles).toHaveLength(2);
  });

  it('un solo principal; si se marcan dos, 400', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.post('/clients', {
      name: 'X',
      domains: [{ domain: 'a.com' }, { domain: 'b.com', isPrimary: true }],
    });
    expect(
      full(res)
        .domains.filter((d) => d.isPrimary)
        .map((d) => d.domain),
    ).toEqual(['b.com']);
    const two = await team.admin.post('/clients', {
      name: 'Y',
      domains: [
        { domain: 'c.com', isPrimary: true },
        { domain: 'd.com', isPrimary: true },
      ],
    });
    expect(two.statusCode).toBe(400);
  });

  it('un dominio pertenece a un solo cliente: 409', async () => {
    const team = await setupTeam(db());
    await insertClient(db(), { name: 'Dueño', domains: ['tomado.com'] });
    const res = await team.admin.post('/clients', {
      name: 'Otro',
      domains: [{ domain: 'TOMADO.com' }],
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('DOMAIN_TAKEN');
  });

  it('CUIT, dominio o URL inválidos: 400', async () => {
    const team = await setupTeam(db());
    for (const payload of [
      { name: 'X', taxId: '20123456789' },
      { name: 'X', domains: [{ domain: 'no es un dominio' }] },
      { name: 'X', googleProfiles: [{ name: 'Ficha', url: 'http://inseguro.com' }] },
      { name: '   ' },
    ]) {
      const res = await team.admin.post('/clients', payload);
      expect(res.statusCode).toBe(400);
    }
  });

  it('PATCH con domains reemplaza la lista; sin domains, no la toca', async () => {
    const team = await setupTeam(db());
    const created = await insertClient(db(), { name: 'X', domains: ['viejo.com', 'otro.com'] });
    const kept = await team.admin.patch(`/clients/${created.id}`, { status: 'pausado' });
    expect(full(kept).domains).toHaveLength(2);
    expect(full(kept).status).toBe('pausado');
    const res = await team.admin.patch(`/clients/${created.id}`, {
      domains: [{ domain: 'nuevo.com' }],
    });
    expect(full(res).domains.map((d) => d.domain)).toEqual(['nuevo.com']);
    // El mismo cliente puede volver a cargar su propio dominio.
    const same = await team.admin.patch(`/clients/${created.id}`, {
      domains: [{ domain: 'nuevo.com' }, { domain: 'viejo.com' }],
    });
    expect(same.statusCode).toBe(200);
  });

  it('el responsable tiene que ser un admin activo', async () => {
    const team = await setupTeam(db());
    const res = await team.admin.post('/clients', {
      name: 'X',
      responsibleId: team.users.brenda.id,
    });
    expect(res.statusCode).toBe(400);
  });

  it('filtros por estado, mantenimiento, responsable y búsqueda por dominio', async () => {
    const team = await setupTeam(db());
    await insertClient(db(), { name: 'A', status: 'baja', domains: ['aaa.com'] });
    await insertClient(db(), {
      name: 'B',
      maintenanceType: 'completo',
      responsibleId: team.users.ema.id,
    });
    await insertClient(db(), { name: 'C_100%' });
    const names = async (query: string) =>
      ((await team.admin.get(`/clients${query}`)).json() as ClientListResponse).clients.map(
        (c) => c.name,
      );
    expect(await names('?status=baja')).toEqual(['A']);
    expect(await names('?maintenanceType=completo')).toEqual(['B']);
    expect(await names(`?responsibleId=${team.users.ema.id}`)).toEqual(['B']);
    expect(await names('?q=AAA.c')).toEqual(['A']);
    // `%` y `_` se buscan literalmente.
    expect(await names('?q=%25')).toEqual(['C_100%']);
    expect((await team.admin.get('/clients?status=otro')).statusCode).toBe(400);
  });
});

describe('proyectos', () => {
  it('alta, edición, color en mayúsculas, archivar y desarchivar', async () => {
    const team = await setupTeam(db());
    const client = await insertClient(db(), { name: 'Cliente' });
    const res = await team.admin.post('/projects', {
      name: 'Web nueva',
      clientId: client.id,
      type: 'web_mobile',
      color: '#2e1941',
    });
    expect(res.statusCode).toBe(201);
    const { project } = res.json() as ProjectResponse;
    expect(project).toMatchObject({
      color: '#2E1941',
      type: 'web_mobile',
      status: 'activo',
      client: { id: client.id, name: 'Cliente' },
      archivedAt: null,
      members: [],
    });

    const archived = await team.admin.patch(`/projects/${project.id}`, { archived: true });
    expect((archived.json() as ProjectResponse).project.archivedAt).not.toBeNull();
    const back = await team.admin.patch(`/projects/${project.id}`, { archived: false });
    expect((back.json() as ProjectResponse).project.archivedAt).toBeNull();

    const bad = await team.admin.post('/projects', { name: 'X', color: 'violeta' });
    expect(bad.statusCode).toBe(400);
    const noClient = await team.admin.post('/projects', {
      name: 'X',
      clientId: '00000000-0000-4000-8000-000000000000',
    });
    expect(noClient.statusCode).toBe(400);
  });

  it('un member asignado edita nombre, descripción, tipo, estado y color', async () => {
    const team = await setupTeam(db());
    const project = await insertProject(db(), { members: [team.users.brenda.id] });
    const res = await team.brenda.patch(`/projects/${project.id}`, {
      name: 'Renombrado',
      description: 'Algo',
      type: 'mobile',
      status: 'pausado',
      color: '#33ffbb',
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as ProjectResponse).project).toMatchObject({
      name: 'Renombrado',
      status: 'pausado',
      color: '#33FFBB',
    });
  });

  it('detalle con miembros y conteo de tareas por estado', async () => {
    const team = await setupTeam(db());
    const project = await insertProject(db(), {
      members: [team.users.brenda.id, team.users.aure.id],
    });
    const base = { projectId: project.id, createdBy: team.users.martin.id };
    await insertTask(db(), base);
    await insertTask(db(), base);
    await insertTask(db(), { ...base, status: 'completada' });
    const res = await team.brenda.get(`/projects/${project.id}`);
    const body = (res.json() as ProjectResponse).project;
    expect(body.members.map((m) => m.name)).toEqual(['Aure', 'Brenda']);
    expect(body.taskCounts).toEqual({ en_progreso: 2, completada: 1 });
  });
});
