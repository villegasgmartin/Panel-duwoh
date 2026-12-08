import { describe, expect, it } from 'vitest';
import { loadConfig, loadDatabaseUrl } from './env.js';
import { EnvError } from './parse-env.js';

const valid = {
  API_URL: 'http://localhost:3000',
  WEB_ORIGIN: 'http://localhost:5173',
  DATABASE_URL: 'postgres://user:secreto-super-privado@localhost:5432/panel_duwoh',
};

function problemsOf(source: Record<string, string | undefined>): string[] {
  try {
    loadConfig(source);
  } catch (error) {
    if (error instanceof EnvError) return [...error.problems];
    throw error;
  }
  throw new Error('loadConfig no falló');
}

describe('loadConfig', () => {
  it('acepta una configuración válida y aplica valores por defecto', () => {
    const config = loadConfig(valid);
    expect(config).toMatchObject({
      nodeEnv: 'development',
      port: 3000,
      webOrigin: valid.WEB_ORIGIN,
    });
  });

  it('usa PORT (Railway) si no hay API_PORT', () => {
    expect(loadConfig({ ...valid, PORT: '8080' }).port).toBe(8080);
    expect(loadConfig({ ...valid, PORT: '8080', API_PORT: '4000' }).port).toBe(4000);
  });

  it('nombra la variable que falta', () => {
    expect(problemsOf({ ...valid, DATABASE_URL: undefined })).toEqual(['DATABASE_URL: falta']);
  });

  it('trata una variable vacía como faltante', () => {
    expect(problemsOf({ ...valid, DATABASE_URL: '' })).toEqual(['DATABASE_URL: falta']);
  });

  it('nombra la variable inválida', () => {
    expect(problemsOf({ ...valid, WEB_ORIGIN: 'http://localhost:5173/' })).toEqual([
      'WEB_ORIGIN: no debe terminar en "/"',
    ]);
    expect(problemsOf({ ...valid, DATABASE_URL: 'mysql://x@localhost/db' })[0]).toMatch(
      /^DATABASE_URL: /,
    );
    expect(
      problemsOf({ ...valid, DATABASE_URL: `${valid.DATABASE_URL}?schema=public` })[0],
    ).toMatch(/^DATABASE_URL: sacá "\?schema=/);
  });

  it('lista todas las que fallan y nunca muestra los valores', () => {
    const source = {
      WEB_ORIGIN: 'no-es-url',
      DATABASE_URL: 'mysql://user:secreto-super-privado@h/db',
    };
    const problems = problemsOf(source);
    const message = new EnvError(problems).message;
    expect(problems.map((p) => p.split(':')[0])).toEqual(['API_URL', 'WEB_ORIGIN', 'DATABASE_URL']);
    expect(message).toContain('API_URL: falta');
    expect(message).not.toContain('secreto-super-privado');
    expect(message).not.toContain('no-es-url');
  });
});

describe('loadDatabaseUrl', () => {
  it('solo exige DATABASE_URL', () => {
    expect(loadDatabaseUrl({ DATABASE_URL: valid.DATABASE_URL })).toBe(valid.DATABASE_URL);
    expect(() => loadDatabaseUrl({})).toThrow(EnvError);
  });
});
