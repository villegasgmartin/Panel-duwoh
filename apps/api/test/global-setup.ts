import type { TestProject } from 'vitest/node';
import { createDb } from '../src/db/client.js';
import { runMigrations } from '../src/db/migrate.js';
import { getTestDatabaseUrl } from './test-database-url.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  const database = createDb(databaseUrl);
  try {
    await runMigrations(database.db);
  } finally {
    await database.close();
  }
  project.provide('databaseUrl', databaseUrl);
}
