import { loadDatabaseUrl } from '../config/env.js';
import { EnvError } from '../config/parse-env.js';
import { createDb } from '../db/client.js';
import { runMigrations } from '../db/migrate.js';

try {
  const database = createDb(loadDatabaseUrl());
  try {
    await runMigrations(database.db);
    console.warn('[db:migrate] migraciones aplicadas');
  } finally {
    await database.close();
  }
} catch (error) {
  console.error('[db:migrate]', error instanceof EnvError ? error.message : error);
  process.exit(1);
}
