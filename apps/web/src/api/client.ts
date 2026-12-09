import { AUTH_ERRORS, apiErrorSchema } from '@duwoh/shared';
import { z } from 'zod';

/** Error de la API ya parseado: `{ error: { code, message } }` + status HTTP. */
export class ApiRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export const NETWORK_ERROR = 'NETWORK_ERROR';
const GENERIC_MESSAGE = 'Algo salió mal. Probá de nuevo en un momento.';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions<T> {
  method?: Method;
  body?: unknown;
  /** Valida la respuesta. Sin schema, la respuesta se descarta (204 y similares). */
  schema?: z.ZodType<T>;
}

export interface ApiClient {
  request<T = void>(path: string, options?: RequestOptions<T>): Promise<T>;
  /** Avisa cuando la sesión venció y no se pudo renovar. Devuelve la función para desuscribirse. */
  onSessionExpired(listener: () => void): () => void;
}

/** Rutas de auth: un 401 ahí es la respuesta en sí, no un access token vencido. */
const NO_REFRESH_PATHS = ['/auth/'];
/** Si otra pestaña renovó primero, sus cookies nuevas tardan un instante en llegar. */
const STALE_RETRY_DELAY_MS = 250;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function rateLimitMessage(response: Response): string {
  const seconds = Number(response.headers.get('retry-after'));
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 'Demasiados intentos. Probá de nuevo en unos minutos.';
  }
  const minutes = Math.ceil(seconds / 60);
  return `Demasiados intentos. Probá de nuevo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`;
}

async function toError(response: Response): Promise<ApiRequestError> {
  let parsed: z.infer<typeof apiErrorSchema> | undefined;
  try {
    parsed = apiErrorSchema.safeParse(await response.json()).data;
  } catch {
    parsed = undefined;
  }
  const code = parsed?.error.code ?? `HTTP_${response.status}`;
  const message =
    response.status === 429
      ? rateLimitMessage(response)
      : (parsed?.error.message ?? GENERIC_MESSAGE);
  return new ApiRequestError(code, message, response.status);
}

export function createApiClient({
  baseUrl,
  fetchImpl = (...args) => fetch(...args),
}: {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}): ApiClient {
  const listeners = new Set<() => void>();
  let refreshing: Promise<boolean> | null = null;

  async function send(path: string, method: Method, body: unknown): Promise<Response> {
    try {
      return await fetchImpl(`${baseUrl}${path}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ApiRequestError(
        NETWORK_ERROR,
        'No hay conexión con el servidor. Revisá tu internet.',
        0,
      );
    }
  }

  async function refreshOnce(): Promise<boolean> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await send('/auth/refresh', 'POST', undefined);
      if (response.ok) return true;
      const error = await toError(response);
      if (error.code !== AUTH_ERRORS.SESSION_STALE || attempt > 0) return false;
      // Otra pestaña rotó el refresh token: con sus cookies nuevas, el próximo intento sale bien.
      await wait(STALE_RETRY_DELAY_MS);
    }
    return false;
  }

  /** Todas las requests que reciben 401 a la vez comparten una sola renovación. */
  function refresh(): Promise<boolean> {
    refreshing ??= refreshOnce()
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }

  async function request<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
    const { method = 'GET', body, schema } = options;
    let response = await send(path, method, body);

    if (response.status === 401 && !NO_REFRESH_PATHS.some((prefix) => path.startsWith(prefix))) {
      if (await refresh()) {
        response = await send(path, method, body);
      }
      if (response.status === 401) {
        listeners.forEach((listener) => listener());
      }
    }

    if (!response.ok) throw await toError(response);
    if (!schema) return undefined as T;

    const result = schema.safeParse(await response.json());
    if (!result.success)
      throw new ApiRequestError('INVALID_RESPONSE', GENERIC_MESSAGE, response.status);
    return result.data;
  }

  return {
    request,
    onSessionExpired(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const apiUrl = z
  .url({ message: 'VITE_API_URL tiene que ser una URL (ej. http://localhost:3000).' })
  .transform((url) => url.replace(/\/+$/, ''))
  .parse(import.meta.env.VITE_API_URL);

export const api = createApiClient({ baseUrl: apiUrl });
