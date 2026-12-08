import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type { AppConfig } from './config/env.js';
import type { Database } from './db/client.js';
import { registerErrorHandling } from './plugins/errors.js';
import { healthRoutes } from './routes/health.js';

export interface AppDeps {
  config: AppConfig;
  db: Database;
  /** Chequeo de la base para /health. */
  pingDb: () => Promise<void>;
}

const REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.password_hash',
];

function loggerFor(nodeEnv: AppConfig['nodeEnv']): NonNullable<FastifyServerOptions['logger']> {
  if (nodeEnv === 'test') return false;
  if (nodeEnv === 'development') {
    return {
      redact: REDACT,
      transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname' } },
    };
  }
  return { redact: REDACT };
}

/** Arma la app sin escuchar: server.ts la levanta y los tests usan inject(). */
export async function buildApp(deps: AppDeps) {
  const app = Fastify({
    logger: loggerFor(deps.config.nodeEnv),
    // Railway pone un proxy delante: la IP real viene en X-Forwarded-For.
    trustProxy: true,
  });

  registerErrorHandling(app);
  await app.register(helmet);
  await app.register(cors, { origin: [deps.config.webOrigin], credentials: true });

  healthRoutes(app, deps.pingDb);

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
