import { emailSchema } from '@duwoh/shared';
import { checkPasswordStrength } from '@duwoh/shared/password-strength';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { parseEnv } from '../config/parse-env.js';
import { hashPassword } from '../lib/password.js';
import type { Database } from './client.js';
import { users } from './schema/index.js';

export interface SeedAdmin {
  name: string;
  email: string;
  password: string;
}

export class SeedError extends Error {
  override name = 'SeedError';
}

const adminFields = (n: 1 | 2) => ({
  [`SEED_ADMIN_${n}_NAME`]: z.string().trim().min(1, 'no puede estar vacío'),
  [`SEED_ADMIN_${n}_EMAIL`]: emailSchema,
  [`SEED_ADMIN_${n}_PASSWORD`]: z.string(),
});

/** Lee SEED_ADMIN_{1,2}_{NAME,EMAIL,PASSWORD}. */
export function loadSeedAdmins(
  source: Record<string, string | undefined> = process.env,
): SeedAdmin[] {
  const env = parseEnv(z.object({ ...adminFields(1), ...adminFields(2) }), source) as Record<
    string,
    string
  >;
  return ([1, 2] as const).map((n) => ({
    name: env[`SEED_ADMIN_${n}_NAME`] ?? '',
    email: env[`SEED_ADMIN_${n}_EMAIL`] ?? '',
    password: env[`SEED_ADMIN_${n}_PASSWORD`] ?? '',
  }));
}

export interface SeedResult {
  created: string[];
  updated: string[];
  unchanged: string[];
}

/**
 * Crea o actualiza los admins. Idempotente: si el email ya existe, lo deja como admin activo
 * y NO cambia su contraseña.
 */
export async function seedAdmins(db: Database, admins: SeedAdmin[]): Promise<SeedResult> {
  const normalized = admins.map((admin) => ({ ...admin, email: emailSchema.parse(admin.email) }));

  // Validar todo antes de escribir nada.
  for (const admin of normalized) {
    const strength = checkPasswordStrength(admin.password, [admin.name, admin.email]);
    if (!strength.ok) {
      throw new SeedError(
        `La contraseña de ${admin.email} no cumple la política: ${strength.problems.join(' ')}`,
      );
    }
  }

  const result: SeedResult = { created: [], updated: [], unchanged: [] };

  await db.transaction(async (tx) => {
    for (const admin of normalized) {
      const [existing] = await tx.select().from(users).where(eq(users.email, admin.email));
      if (!existing) {
        await tx.insert(users).values({
          email: admin.email,
          name: admin.name,
          passwordHash: await hashPassword(admin.password),
          role: 'admin',
        });
        result.created.push(admin.email);
      } else if (existing.role !== 'admin' || !existing.isActive) {
        await tx
          .update(users)
          .set({ role: 'admin', isActive: true })
          .where(eq(users.id, existing.id));
        result.updated.push(admin.email);
      } else {
        result.unchanged.push(admin.email);
      }
    }
  });

  return result;
}
