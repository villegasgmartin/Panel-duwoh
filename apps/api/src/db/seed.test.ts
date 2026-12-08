import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../test/helpers.js';
import { verifyPassword } from '../lib/password.js';
import { users } from './schema/index.js';
import { loadSeedAdmins, type SeedAdmin, seedAdmins, SeedError } from './seed.js';

const { db } = useTestDb();

const admins: SeedAdmin[] = [
  { name: 'Martin', email: 'Martin@Duwoh.com ', password: 'tornillo-Marte-violeta-1987!' },
  { name: 'Ema', email: 'ema@duwoh.com', password: 'lampara-Neptuno-coral-2041?' },
];

describe('seedAdmins', () => {
  it('crea los dos admins con email normalizado y contraseña hasheada', async () => {
    const result = await seedAdmins(db, admins);
    expect(result.created).toEqual(['martin@duwoh.com', 'ema@duwoh.com']);

    const rows = await db.select().from(users).orderBy(users.email);
    expect(rows.map((u) => [u.email, u.role, u.isActive])).toEqual([
      ['ema@duwoh.com', 'admin', true],
      ['martin@duwoh.com', 'admin', true],
    ]);
    const martin = rows.find((u) => u.email === 'martin@duwoh.com');
    expect(await verifyPassword(martin?.passwordHash ?? '', 'tornillo-Marte-violeta-1987!')).toBe(
      true,
    );
  });

  it('es idempotente: correrlo dos veces no duplica', async () => {
    await seedAdmins(db, admins);
    const second = await seedAdmins(db, admins);
    expect(second).toEqual({
      created: [],
      updated: [],
      unchanged: ['martin@duwoh.com', 'ema@duwoh.com'],
    });
    expect(await db.$count(users)).toBe(2);
  });

  it('no pisa la contraseña de un usuario existente y lo deja como admin activo', async () => {
    await seedAdmins(db, admins);
    const before = await db.select().from(users).where(eq(users.email, 'ema@duwoh.com'));
    await db
      .update(users)
      .set({ role: 'member', isActive: false })
      .where(eq(users.email, 'ema@duwoh.com'));

    const result = await seedAdmins(db, [
      admins[0]!,
      { ...admins[1]!, password: 'otra-Contraseña-distinta-2099#' },
    ]);
    expect(result.updated).toEqual(['ema@duwoh.com']);

    const [after] = await db.select().from(users).where(eq(users.email, 'ema@duwoh.com'));
    expect(after).toMatchObject({
      role: 'admin',
      isActive: true,
      passwordHash: before[0]?.passwordHash,
    });
  });

  it('rechaza una contraseña débil sin escribir nada', async () => {
    const weak = [admins[0]!, { ...admins[1]!, password: 'contraseña123' }];
    await expect(seedAdmins(db, weak)).rejects.toBeInstanceOf(SeedError);
    expect(await db.$count(users)).toBe(0);
  });

  it('el mensaje de error no incluye la contraseña', async () => {
    const weak = [{ ...admins[0]!, password: 'martin123456789' }];
    await expect(seedAdmins(db, weak)).rejects.not.toThrow(/martin123456789/);
  });
});

describe('loadSeedAdmins', () => {
  it('lee y normaliza las variables SEED_ADMIN_*', () => {
    const result = loadSeedAdmins({
      SEED_ADMIN_1_NAME: 'Martin',
      SEED_ADMIN_1_EMAIL: ' MARTIN@duwoh.com',
      SEED_ADMIN_1_PASSWORD: 'x',
      SEED_ADMIN_2_NAME: 'Ema',
      SEED_ADMIN_2_EMAIL: 'ema@duwoh.com',
      SEED_ADMIN_2_PASSWORD: 'y',
    });
    expect(result.map((a) => a.email)).toEqual(['martin@duwoh.com', 'ema@duwoh.com']);
  });

  it('dice qué variable falta', () => {
    expect(() => loadSeedAdmins({ SEED_ADMIN_1_NAME: 'Martin' })).toThrow(
      /SEED_ADMIN_1_EMAIL: falta/,
    );
  });
});
