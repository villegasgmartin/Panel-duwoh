import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../test/helpers.js';
import { users } from './schema/index.js';

const { db } = useTestDb();

/** Postgres envuelve el error original; el código SQLSTATE está en `cause`. */
async function sqlStateOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    const err = error as { code?: string; cause?: { code?: string } };
    return err.cause?.code ?? err.code;
  }
  return undefined;
}

describe('tabla users', () => {
  it('aplica valores por defecto: member, activo, timestamps', async () => {
    const [user] = await db
      .insert(users)
      .values({ email: 'aure@duwoh.com', name: 'Aure' })
      .returning();
    expect(user).toMatchObject({
      role: 'member',
      isActive: true,
      passwordHash: null,
      googleSub: null,
    });
    expect(user?.createdAt).toBeInstanceOf(Date);
  });

  it('el email es único', async () => {
    await db.insert(users).values({ email: 'brenda@duwoh.com', name: 'Brenda' });
    expect(
      await sqlStateOf(db.insert(users).values({ email: 'brenda@duwoh.com', name: 'Otra' })),
    ).toBe('23505');
  });

  it('rechaza emails sin normalizar, así no se cuelan duplicados con mayúsculas', async () => {
    expect(
      await sqlStateOf(db.insert(users).values({ email: 'Brenda@Duwoh.com', name: 'B' })),
    ).toBe('23514');
  });

  it('google_sub es único cuando está presente', async () => {
    await db.insert(users).values({ email: 'a@duwoh.com', name: 'A', googleSub: 'sub-1' });
    await db.insert(users).values({ email: 'b@duwoh.com', name: 'B' });
    await db.insert(users).values({ email: 'c@duwoh.com', name: 'C' });
    expect(
      await sqlStateOf(
        db.insert(users).values({ email: 'd@duwoh.com', name: 'D', googleSub: 'sub-1' }),
      ),
    ).toBe('23505');
  });
});
