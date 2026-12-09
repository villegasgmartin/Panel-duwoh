import type { FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.js';
import type { Database } from '../db/client.js';
import type { BackgroundTasks } from '../lib/background.js';
import type { Mailer } from '../lib/mailer.js';
import type { Clock } from '../lib/tokens.js';

export interface RouteDeps {
  config: AppConfig;
  db: Database;
  clock: Clock;
  mailer: Mailer;
  background: BackgroundTasks;
  /** preHandler de las rutas que requieren sesión. */
  authenticate: (request: FastifyRequest) => Promise<void>;
}
