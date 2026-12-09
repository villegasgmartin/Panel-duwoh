import { describe, expect, it } from 'vitest';
import { buildTestApp, testConfig, useTestDb } from '../test/helpers.js';

const database = useTestDb();

describe('GET /health', () => {
  it('responde 200 con la base disponible', async () => {
    const app = await buildTestApp({ db: database.db, pingDb: database.ping });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', db: 'ok' });
  });

  it('responde 503 sin exponer el error si la base no responde', async () => {
    const app = await buildTestApp({
      db: database.db,
      pingDb: () => Promise.reject(new Error('connect ECONNREFUSED 10.0.0.1:5432')),
    });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: 'error', db: 'error' });
    expect(res.body).not.toContain('ECONNREFUSED');
  });
});

describe('formato de errores', () => {
  it('ruta inexistente → 404 { error: { code, message } }', async () => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({ method: 'GET', url: '/no-existe' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('error no previsto → 500 genérico, sin detalle', async () => {
    const app = await buildTestApp({ db: database.db });
    app.get('/explota', () => {
      throw new Error('detalle interno: password=abc');
    });
    const res = await app.inject({ method: 'GET', url: '/explota' });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error inesperado.' },
    });
    expect(res.body).not.toContain('detalle interno');
  });

  it('body inválido → 400 con forma de error', async () => {
    const app = await buildTestApp({ db: database.db });
    app.post('/eco', (request) => request.body);
    const res = await app.inject({
      method: 'POST',
      url: '/eco',
      headers: { 'content-type': 'application/json', origin: testConfig.webOrigin },
      payload: '{ no es json',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      error: { code: expect.any(String), message: expect.any(String) },
    });
  });
});

describe('CORS', () => {
  it('permite WEB_ORIGIN con credenciales', async () => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: testConfig.webOrigin },
    });
    expect(res.headers['access-control-allow-origin']).toBe(testConfig.webOrigin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('no devuelve cabeceras CORS para otro origen', async () => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.example.com' },
    });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('seguridad', () => {
  it('envía cabeceras de helmet', async () => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('CORS', () => {
  it.each(['PATCH', 'PUT', 'DELETE'])('el front puede mandar %s (preflight)', async (method) => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/users/x',
      headers: { origin: testConfig.webOrigin, 'access-control-request-method': method },
    });
    expect(res.statusCode).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(testConfig.webOrigin);
    expect(String(res.headers['access-control-allow-methods'])).toContain(method);
  });

  it('otro origen no recibe permiso', async () => {
    const app = await buildTestApp({ db: database.db });
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/users/x',
      headers: { origin: 'https://otro.example', 'access-control-request-method': 'PATCH' },
    });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
