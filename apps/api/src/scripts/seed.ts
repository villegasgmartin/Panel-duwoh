import { loadDatabaseUrl } from '../config/env.js';
import { EnvError } from '../config/parse-env.js';
import { createDb } from '../db/client.js';
import { loadSeedAdmins, seedAdmins, SeedError } from '../db/seed.js';

try {
  const admins = loadSeedAdmins();
  const database = createDb(loadDatabaseUrl());
  try {
    const { created, updated, unchanged } = await seedAdmins(database.db, admins);
    console.warn(
      `[db:seed] creados: ${created.join(', ') || '—'} · actualizados: ${updated.join(', ') || '—'} · sin cambios: ${unchanged.join(', ') || '—'}`,
    );
  } finally {
    await database.close();
  }
} catch (error) {
  const known = error instanceof EnvError || error instanceof SeedError;
  console.error('[db:seed]', known ? error.message : error);
  process.exit(1);
}
