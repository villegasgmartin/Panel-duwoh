import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import Fastify, { type FastifyServerOptions } from 'fastify';
import { registerAuth } from './auth/plugin.js';
import type { AppConfig } from './config/env.js';
import type { Database } from './db/client.js';
import { createBackgroundTasks } from './lib/background.js';
import { createCloudinary, type ImageStorage } from './lib/cloudinary.js';
import { LOCAL_MAIL_DIR, createFileMailer, createResendMailer, type Mailer } from './lib/mailer.js';
import { systemClock, type Clock } from './lib/tokens.js';
import { registerErrorHandling } from './plugins/errors.js';
import { attachmentRoutes } from './routes/attachments.js';
import { authRoutes } from './routes/auth.js';
import { commentRoutes } from './routes/comments.js';
import { clientRoutes } from './routes/clients.js';
import { healthRoutes } from './routes/health.js';
import { meRoutes } from './routes/me.js';
import { portalRoutes } from './routes/portal.js';
import { projectRoutes } from './routes/projects.js';
import { taskRoutes } from './routes/tasks.js';
import { timeRoutes } from './routes/time.js';
import { userRoutes } from './routes/users.js';

export interface AppDeps {
  config: AppConfig;
  db: Database;
  /** Chequeo de la base para /health. */
  pingDb: () => Promise<void>;
  /** Por defecto, la hora del sistema. Los tests la controlan. */
  clock?: Clock;
  /** Por defecto: Resend si está configurado; si no, archivos en apps/api/.mail/. */
  mailer?: Mailer;
  /** Por defecto: Cloudinary si está configurado. Los tests pasan uno falso. */
  images?: ImageStorage | undefined;
  /** Solo tests: captura los logs (con la misma redaction que producción). */
  logStream?: NodeJS.WritableStream;
}

const REDACT = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.password_hash',
  '*.currentPassword',
  '*.newPassword',
  '*.token',
];

function loggerFor(
  nodeEnv: AppConfig['nodeEnv'],
  stream: NodeJS.WritableStream | undefined,
): NonNullable<FastifyServerOptions['logger']> {
  if (stream) return { level: 'info', redact: REDACT, stream };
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
  const { config, db } = deps;
  const app = Fastify({
    logger: loggerFor(config.nodeEnv, deps.logStream),
    // Solo se confía en X-Forwarded-For hasta TRUST_PROXY_HOPS saltos (Railway: 1). Con 0 se usa
    // la IP de la conexión: la cabecera la puede inventar el cliente y saltear el límite de intentos.
    trustProxy: (_address, hop) => hop < config.trustProxyHops,
  });

  const clock = deps.clock ?? systemClock;
  const mailer =
    deps.mailer ??
    (config.email
      ? createResendMailer(config.email.resendApiKey, config.email.from)
      : createFileMailer(LOCAL_MAIL_DIR, (file) =>
          app.log.info(`email guardado en apps/api/.mail/${file}`),
        ));

  const background = createBackgroundTasks();
  app.decorate('background', background);
  // El cierre ordenado espera a que terminen los emails pendientes.
  app.addHook('onClose', () => background.idle());

  registerErrorHandling(app);
  await app.register(helmet);
  // @fastify/cors solo permite GET, HEAD y POST por defecto: PATCH, PUT y DELETE van explícitos.
  await app.register(cors, {
    origin: [config.webOrigin],
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'],
  });
  await app.register(cookie);
  const authenticate = registerAuth(app, { config, db, clock });

  healthRoutes(app, deps.pingDb);
  const images =
    'images' in deps ? deps.images : config.cloudinary && createCloudinary(config.cloudinary);
  const routeDeps = { config, db, clock, mailer, background, authenticate, images };
  authRoutes(app, routeDeps);
  meRoutes(app, routeDeps);
  userRoutes(app, routeDeps);
  clientRoutes(app, routeDeps);
  projectRoutes(app, routeDeps);
  taskRoutes(app, routeDeps);
  commentRoutes(app, routeDeps);
  attachmentRoutes(app, routeDeps);
  timeRoutes(app, routeDeps);
  portalRoutes(app, routeDeps);

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
