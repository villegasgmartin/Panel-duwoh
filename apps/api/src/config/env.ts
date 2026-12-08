import { z } from 'zod';
import { parseEnv } from './parse-env.js';

const port = z.coerce.number().int().min(1).max(65_535);

export const databaseUrlSchema = z
  .url('debe ser una URL')
  .refine(
    (value) => /^postgres(ql)?:\/\//.test(value),
    'debe empezar con postgres:// o postgresql://',
  )
  .refine(
    (value) => !URL.canParse(value) || !new URL(value).searchParams.has('schema'),
    'sacá "?schema=…" (es sintaxis de Prisma; Postgres lo rechaza)',
  );

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: port.optional(),
    /** Lo inyecta Railway. Se usa si no hay API_PORT. */
    PORT: port.optional(),
    API_URL: z.url('debe ser una URL'),
    WEB_ORIGIN: z
      .url('debe ser una URL')
      .refine((value) => !value.endsWith('/'), 'no debe terminar en "/"'),
    COOKIE_DOMAIN: z.string().optional(),
    DATABASE_URL: databaseUrlSchema,
  })
  .transform((env) => ({
    nodeEnv: env.NODE_ENV,
    port: env.API_PORT ?? env.PORT ?? 3000,
    apiUrl: env.API_URL,
    webOrigin: env.WEB_ORIGIN,
    cookieDomain: env.COOKIE_DOMAIN,
    databaseUrl: env.DATABASE_URL,
  }));

export type AppConfig = z.output<typeof envSchema>;

export function loadConfig(source: Record<string, string | undefined> = process.env): AppConfig {
  return parseEnv(envSchema, source);
}

export function loadDatabaseUrl(source: Record<string, string | undefined> = process.env): string {
  return parseEnv(z.object({ DATABASE_URL: databaseUrlSchema }), source).DATABASE_URL;
}
