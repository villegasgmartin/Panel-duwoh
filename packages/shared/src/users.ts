import { z } from 'zod';

/** Email normalizado: sin espacios y en minúsculas. Así se guarda y se compara. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Email inválido.'));
