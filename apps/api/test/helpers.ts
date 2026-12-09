import { afterAll, beforeEach, inject } from 'vitest';
import { buildApp, type AppDeps } from '../src/app.js';
import type { AppConfig } from '../src/config/env.js';
import { createDb } from '../src/db/client.js';

export const testConfig: AppConfig = {
  nodeEnv: 'test',
  port: 0,
  apiUrl: 'http://localhost:3000',
  webOrigin: 'http://localhost:5173',
  cookieDomain: undefined,
  databaseUrl: 'postgres://unused/unused_test',
  jwtAccessSecret: 'secreto-de-tests-con-mas-de-32-caracteres',
  trustProxyHops: 0,
  email: undefined,
  cloudinary: undefined,
};

/** Conexión a la base de tests para el archivo actual; vacía las tablas antes de cada test. */
export function useTestDb() {
  const database = createDb(inject('databaseUrl'));
  beforeEach(async () => {
    await database.sql`truncate table time_entries, task_attachments, task_comments, task_events, tasks, project_members, project_viewers, projects, client_domains, client_google_profiles, clients, users, auth_rate_limits restart identity cascade`;
  });
  afterAll(() => database.close());
  return database;
}

export function buildTestApp(overrides: Partial<AppDeps> & Pick<AppDeps, 'db'>) {
  return buildApp({ config: testConfig, pingDb: async () => {}, ...overrides });
}
