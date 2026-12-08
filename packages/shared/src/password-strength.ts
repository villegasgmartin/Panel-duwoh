import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as es from '@zxcvbn-ts/language-es-es';
import { PASSWORD_MIN_SCORE, passwordSchema } from './password.js';

let factory: ZxcvbnFactory | undefined;

function getFactory(): ZxcvbnFactory {
  factory ??= new ZxcvbnFactory({
    translations: es.translations,
    graphs: common.adjacencyGraphs,
    dictionary: { ...common.dictionary, ...es.dictionary },
  });
  return factory;
}

export interface PasswordStrengthResult {
  ok: boolean;
  /** 0 (muy débil) a 4 (muy fuerte). */
  score: number;
  /** Motivos por los que no cumple, listos para mostrar. Vacío si `ok`. */
  problems: string[];
  suggestions: string[];
}

/**
 * Política completa: largo (passwordSchema) + fortaleza zxcvbn ≥ PASSWORD_MIN_SCORE.
 * `userInputs`: datos del usuario (nombre, email) que no deberían formar parte de la contraseña.
 */
export function checkPasswordStrength(
  password: string,
  userInputs: string[] = [],
): PasswordStrengthResult {
  const problems = passwordSchema.safeParse(password).error?.issues.map((i) => i.message) ?? [];
  const result = getFactory().check(password.slice(0, 256), userInputs);
  if (result.score < PASSWORD_MIN_SCORE) {
    problems.push(result.feedback.warning ?? 'La contraseña es demasiado fácil de adivinar.');
  }
  return {
    ok: problems.length === 0,
    score: result.score,
    problems,
    suggestions: result.feedback.suggestions,
  };
}
