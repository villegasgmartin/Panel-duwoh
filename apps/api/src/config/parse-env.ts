import type { z } from 'zod';

/** Error de configuración: lista las variables que fallan, nunca sus valores. */
export class EnvError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Configuración inválida:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'EnvError';
  }
}

type Source = Record<string, string | undefined>;

/** Las variables vacías (`DATABASE_URL=`) cuentan como ausentes. */
function withoutEmpty(source: Source): Source {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
}

export function parseEnv<S extends z.ZodType>(schema: S, source: Source): z.output<S> {
  const clean = withoutEmpty(source);
  const result = schema.safeParse(clean);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => {
    const key = String(issue.path[0] ?? '(general)');
    return clean[key] === undefined ? `${key}: falta` : `${key}: ${issue.message}`;
  });
  throw new EnvError([...new Set(problems)]);
}
