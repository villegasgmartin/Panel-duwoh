import type { PasswordStrengthResult } from '@duwoh/shared/password-strength';
import { passwordSchema } from '@duwoh/shared';
import { useEffect, useState } from 'react';

type Checker = (password: string, userInputs?: string[]) => PasswordStrengthResult;

let checkerPromise: Promise<Checker> | null = null;

/** Los diccionarios de zxcvbn pesan: se bajan solo en las pantallas que eligen contraseña. */
export function loadPasswordChecker(): Promise<Checker> {
  checkerPromise ??= import('@duwoh/shared/password-strength').then(
    (mod) => mod.checkPasswordStrength,
  );
  return checkerPromise;
}

/** Fortaleza de la contraseña mientras se escribe. `null` mientras carga o si está vacía. */
export function usePasswordStrength(
  password: string,
  userInputs: string[] = [],
): PasswordStrengthResult | null {
  const [checker, setChecker] = useState<Checker | null>(null);
  const inputsKey = userInputs.join('\u0000');

  useEffect(() => {
    let active = true;
    void loadPasswordChecker().then((check) => active && setChecker(() => check));
    return () => {
      active = false;
    };
  }, []);

  if (!checker || !password) return null;
  return checker(password, inputsKey ? inputsKey.split('\u0000') : []);
}

/**
 * Valida una contraseña nueva antes de mandarla. Devuelve el mensaje de error o `null`.
 * La API vuelve a validar todo: esto es para avisar antes.
 */
export async function validateNewPassword(
  password: string,
  confirmation: string,
  userInputs: string[] = [],
): Promise<string | null> {
  const shape = passwordSchema.safeParse(password);
  if (!shape.success) return shape.error.issues[0]?.message ?? 'La contraseña no es válida.';
  const check = await loadPasswordChecker();
  const strength = check(password, userInputs);
  if (!strength.ok) return strength.problems[0] ?? 'La contraseña es demasiado fácil de adivinar.';
  if (password !== confirmation) return 'Las contraseñas no coinciden.';
  return null;
}
