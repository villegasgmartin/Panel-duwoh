interface PgErrorLike {
  code?: unknown;
  constraint_name?: unknown;
  cause?: unknown;
}

/**
 * ¿El error es una violación de unicidad de Postgres (23505)? Si se indica `constraint`, solo esa.
 * Drizzle envuelve el error de postgres.js en `cause`.
 */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && typeof current === 'object' && current !== null; depth++) {
    const pg = current as PgErrorLike;
    if (pg.code === '23505') {
      return constraint === undefined || pg.constraint_name === constraint;
    }
    current = pg.cause;
  }
  return false;
}

/** Patrón de `ilike` que busca el texto tal cual (escapa `%`, `_` y `\`). */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
