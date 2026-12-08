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
    JWT_ACCESS_SECRET: z.string().min(32, 'debe tener al menos 32 caracteres'),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    /** Proxies delante de la API (Railway: 1). 0 = usar la IP de la conexión. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'obligatoria en producción',
      });
    }
    if (env.RESEND_API_KEY && !env.EMAIL_FROM) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM'],
        message: 'obligatoria si hay RESEND_API_KEY',
      });
    }
  })
  .transform((env) => ({
    nodeEnv: env.NODE_ENV,
    port: env.API_PORT ?? env.PORT ?? 3000,
    apiUrl: env.API_URL,
    webOrigin: env.WEB_ORIGIN,
    cookieDomain: env.COOKIE_DOMAIN,
    databaseUrl: env.DATABASE_URL,
    jwtAccessSecret: env.JWT_ACCESS_SECRET,
    trustProxyHops: env.TRUST_PROXY_HOPS,
    email:
      env.RESEND_API_KEY && env.EMAIL_FROM
        ? { resendApiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM }
        : undefined,
  }));

export type AppConfig = z.output<typeof envSchema>;

export function loadConfig(source: Record<string, string | undefined> = process.env): AppConfig {
  return parseEnv(envSchema, source);
}

export function loadDatabaseUrl(source: Record<string, string | undefined> = process.env): string {
  return parseEnv(z.object({ DATABASE_URL: databaseUrlSchema }), source).DATABASE_URL;
}
