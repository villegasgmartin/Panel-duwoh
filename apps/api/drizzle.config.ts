import { defineConfig } from 'drizzle-kit';

// Solo para generar migraciones (db:generate). Aplicarlas: npm run db:migrate.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  strict: true,
});
