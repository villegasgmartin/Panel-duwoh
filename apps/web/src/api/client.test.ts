import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError, createApiClient } from './client';

const json = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

const apiError = (status: number, code: string, message = 'msg') =>
  json(status, { error: { code, message } });

/** fetch falso: responde según la ruta y registra cada llamada. */
function fakeFetch(handler: (path: string, call: number) => Response | Promise<Response>) {
  const calls: string[] = [];
  const fetchImpl = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async (input) => {
    const path = String(input).replace('http://api.test', '');
    calls.push(path);
    return handler(path, calls.filter((p) => p === path).length);
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

describe('cliente HTTP', () => {
  it('manda cookies y JSON', async () => {
    const { fetchImpl } = fakeFetch(() => json(204));
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    await client.request('/auth/login', { method: 'POST', body: { email: 'a@b.c' } });
    expect(fetchImpl).toHaveBeenCalledWith('http://api.test/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.c' }),
    });
  });

  it('parsea errores con forma { error: { code, message } }', async () => {
    const { fetchImpl } = fakeFetch(() => apiError(404, 'NOT_FOUND', 'No existe.'));
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    const error = await client.request('/clients/1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({ code: 'NOT_FOUND', message: 'No existe.', status: 404 });
  });

  it('un error sin forma conocida da un mensaje genérico', async () => {
    const { fetchImpl } = fakeFetch(() => new Response('<html>', { status: 502 }));
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    await expect(client.request('/x')).rejects.toMatchObject({ code: 'HTTP_502', status: 502 });
  });

  it('429 muestra los minutos de retry-after', async () => {
    const { fetchImpl } = fakeFetch(() =>
      json(429, { error: { code: 'RATE_LIMITED', message: 'x' } }, { 'retry-after': '125' }),
    );
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    await expect(client.request('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      message: 'Demasiados intentos. Probá de nuevo en 3 minutos.',
    });
  });

  it('sin red da NETWORK_ERROR', async () => {
    const fetchImpl = vi
      .fn<() => Promise<Response>>()
      .mockRejectedValue(new TypeError('Failed to fetch')) as unknown as typeof fetch;
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    await expect(client.request('/me')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });

  it('con 401 renueva la sesión y reintenta la request', async () => {
    const { fetchImpl, calls } = fakeFetch((path, n) => {
      if (path === '/auth/refresh') return json(200, {});
      return n === 1 ? apiError(401, 'UNAUTHENTICATED') : json(200, { ok: true });
    });
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    const { z } = await import('zod');
    await expect(client.request('/me', { schema: z.object({ ok: z.boolean() }) })).resolves.toEqual(
      { ok: true },
    );
    expect(calls).toEqual(['/me', '/auth/refresh', '/me']);
  });

  it('varias requests con 401 a la vez comparten una sola renovación', async () => {
    let releaseRefresh: () => void = () => {};
    const refreshDone = new Promise<void>((resolve) => (releaseRefresh = resolve));
    const { fetchImpl, calls } = fakeFetch(async (path, n) => {
      if (path === '/auth/refresh') {
        await refreshDone;
        return json(200, {});
      }
      return n === 1 ? apiError(401, 'UNAUTHENTICATED') : json(204);
    });
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    const all = Promise.all([client.request('/a'), client.request('/b'), client.request('/c')]);
    await vi.waitFor(() => expect(calls.filter((p) => p === '/auth/refresh')).toHaveLength(1));
    releaseRefresh();
    await all;
    expect(calls.filter((p) => p === '/auth/refresh')).toHaveLength(1);
    expect(calls.filter((p) => p !== '/auth/refresh')).toHaveLength(6);
  });

  it('si otra pestaña renovó primero (SESSION_STALE), reintenta la renovación una vez', async () => {
    const { fetchImpl, calls } = fakeFetch((path, n) => {
      if (path === '/auth/refresh') return n === 1 ? apiError(401, 'SESSION_STALE') : json(200, {});
      return n === 1 ? apiError(401, 'UNAUTHENTICATED') : json(204);
    });
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    await client.request('/me');
    expect(calls).toEqual(['/me', '/auth/refresh', '/auth/refresh', '/me']);
  });

  it('si la renovación falla, avisa que la sesión venció', async () => {
    const { fetchImpl } = fakeFetch((path) =>
      path === '/auth/refresh'
        ? apiError(401, 'SESSION_REVOKED')
        : apiError(401, 'UNAUTHENTICATED', 'Iniciá sesión.'),
    );
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    const expired = vi.fn<() => void>();
    client.onSessionExpired(expired);
    await expect(client.request('/me')).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
  });

  it('un 401 en rutas de auth no intenta renovar (es la respuesta, no un token vencido)', async () => {
    const { fetchImpl, calls } = fakeFetch(() =>
      apiError(401, 'INVALID_CREDENTIALS', 'Email o contraseña incorrectos.'),
    );
    const client = createApiClient({ baseUrl: 'http://api.test', fetchImpl });
    const expired = vi.fn<() => void>();
    client.onSessionExpired(expired);
    await expect(client.request('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(calls).toEqual(['/auth/login']);
    expect(expired).not.toHaveBeenCalled();
  });
});
