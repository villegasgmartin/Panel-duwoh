import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT_ENV = fileURLToPath(new URL('../../../.env', import.meta.url));

/** DATABASE_URL_TEST desde el entorno o el .env de la raíz. Exige que la base termine en _test. */
export function getTestDatabaseUrl(): string {
  if (!process.env.DATABASE_URL_TEST && existsSync(ROOT_ENV)) process.loadEnvFile(ROOT_ENV);
  const value = process.env.DATABASE_URL_TEST;
  if (!value) {
    throw new Error(
      'Falta DATABASE_URL_TEST (ver .env.example). Los tests de la API usan Postgres.',
    );
  }
  const dbName = new URL(value).pathname.slice(1);
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `DATABASE_URL_TEST apunta a la base "${dbName}", que no termina en _test. ` +
        'Los tests borran datos: se niegan a correr contra otra base.',
    );
  }
  return value;
}
