import { AUTH_ERRORS } from '@duwoh/shared';
import { checkPasswordStrength } from '@duwoh/shared/password-strength';
import { AppError } from '../lib/errors.js';

/** Política completa (largo + zxcvbn ≥ 3). Si no cumple, 400 WEAK_PASSWORD con los motivos. */
export function assertStrongPassword(password: string, userInputs: string[]): void {
  const result = checkPasswordStrength(password, userInputs);
  if (!result.ok) {
    throw new AppError(400, AUTH_ERRORS.WEAK_PASSWORD, result.problems.join(' '));
  }
}
