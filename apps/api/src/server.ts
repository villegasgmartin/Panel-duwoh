import { buildApp } from './app.js';
import { EnvError } from './config/parse-env.js';
import { loadConfig } from './config/env.js';
import { createDb } from './db/client.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const database = createDb(config.databaseUrl);
  const app = await buildApp({ config, db: database.db, pingDb: database.ping });

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} recibido: cerrando`);
    await app.close();
    await database.close();
    process.exit(0);
  };
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ host: '0.0.0.0', port: config.port });
}

main().catch((error: unknown) => {
  if (error instanceof EnvError) {
    console.error(`[api] ${error.message}\nRevisá .env (ver .env.example).`);
  } else {
    console.error('[api] no se pudo iniciar:', error);
  }
  process.exit(1);
});
