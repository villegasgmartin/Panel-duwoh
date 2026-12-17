# Guía de testing del panel

Recorrido por los tests del repo, de la capa más simple a la más completa, con un ejercicio por
capa. Las soluciones están al final de cada sección (desplegables) y se probaron contra el código
actual.

| Capa | Qué prueba | Dónde | Herramientas |
| --- | --- | --- | --- |
| 1. Funciones puras | Lógica sin React ni red | `apps/web/src/**/*Utils.test.ts`, `timeReport.test.ts` | Vitest |
| 2. Contrato | Schemas Zod compartidos | `packages/shared/src/*.test.ts` | Vitest + Zod |
| 3. Componentes y hooks | Lo que ve y hace el usuario | `apps/web/src/**/*.test.tsx` | React Testing Library, user-event, `vi.mock` |
| 4. API | Endpoints reales contra Postgres | `apps/api/src/**/*.test.ts` | Fastify `inject`, base `_test` |
| 5. E2E | Navegador real contra web + API | **no existe todavía** | Playwright (a futuro) |

## 0. Comandos

```bash
npm test
```

Corre todo (shared, API y web). La API necesita Postgres local levantado:

```bash
npm run db:up
```

Un solo archivo o los archivos cuyo nombre contenga un texto:

```bash
npm test -w @duwoh/web -- timeReport
```

Solo los tests cuyo nombre contenga un texto:

```bash
npm test -w @duwoh/web -- -t "termina al día siguiente"
```

Modo watch (vuelve a correr al guardar), parado en el workspace:

```bash
cd apps/web && npx vitest
```

**Técnica para entender cualquier test:** rompé a propósito el código que prueba (cambiá un `<=`
por `<`, borrá una línea) y mirá qué test falla y cómo lo explica. Después deshacé el cambio.

## Vocabulario de Vitest (aparece en todas las capas)

| Pieza | Para qué |
| --- | --- |
| `describe('grupo', () => …)` | Agrupa tests relacionados |
| `it('qué hace', async () => …)` | Un caso. El nombre describe el comportamiento, en español |
| `it.each(casos)('%s …', …)` | El mismo test con varios datos (ver `resources.permissions.test.ts`) |
| `expect(x).toBe(y)` | Igualdad estricta (`===`), para primitivos |
| `expect(x).toEqual(y)` | Igualdad profunda, para objetos y arrays |
| `expect(x).toMatchObject(y)` | `x` contiene al menos lo de `y` |
| `beforeEach` / `afterEach` | Preparar y limpiar antes y después de cada test |
| `vi.fn()` | Función espía: registra cómo la llamaron (`toHaveBeenCalledWith`) |
| `vi.mock('ruta', () => …)` | Reemplaza un módulo entero (por ejemplo, el de la API) |
| `vi.hoisted(() => …)` | Crea valores que el `vi.mock` puede usar (los mocks se ejecutan antes que los imports) |

## 1. Funciones puras

El caso más simple: entra un valor, sale otro. Ejemplo:
`apps/web/src/shared/utils/duration.test.ts`.

```ts
it('formatHours: horas y minutos', () => {
  expect(formatHours(300)).toBe('0:05 h');
  expect(formatHours(8100)).toBe('2:15 h');
});
```

Fijate cómo `timeAgo` recibe `now` como parámetro en vez de leer `new Date()` adentro: así el test
controla la hora y no depende de cuándo se corre. Es la misma idea que el reloj falso de la API
(capa 4).

**TypeScript que aparece acá:** `formToRange` (en `pages/time/timeEntryForm.ts`) devuelve una
**unión discriminada**:

```ts
{ ok: true; startedAt: string; endedAt: string } | { ok: false; error: string }
```

Hasta que no preguntás `if (result.ok)`, TypeScript no te deja leer `result.startedAt`. Eso es
*narrowing*.

### Ejercicio 1

`formToRange` no tiene tests. Creá `apps/web/src/pages/time/timeEntryForm.test.ts` que pruebe:

1. 09:00 a 10:30 da un rango de 90 minutos.
2. 23:00 a 01:00 termina al día siguiente (120 minutos).
3. Sin día, devuelve `{ ok: false, error: 'Completá el día y las horas.' }`.

Pista: la función usa la hora local, así que el ISO exacto depende de la zona de la máquina.
Compará **duraciones**, no strings.

<details>
<summary>Solución</summary>

```ts
import { describe, expect, it } from 'vitest';
import { formToRange, type TimeEntryForm } from './timeEntryForm';

const form = (overrides: Partial<TimeEntryForm> = {}): TimeEntryForm => ({
  date: '2026-12-09',
  start: '09:00',
  end: '10:30',
  note: '',
  ...overrides,
});

const minutes = (startedAt: string, endedAt: string) =>
  (Date.parse(endedAt) - Date.parse(startedAt)) / 60_000;

describe('formToRange', () => {
  it('convierte día y horas en un rango', () => {
    const result = formToRange(form());
    if (!result.ok) throw new Error(result.error);
    expect(minutes(result.startedAt, result.endedAt)).toBe(90);
  });

  it('si el fin es anterior al inicio, termina al día siguiente', () => {
    const result = formToRange(form({ start: '23:00', end: '01:00' }));
    if (!result.ok) throw new Error(result.error);
    expect(minutes(result.startedAt, result.endedAt)).toBe(120);
  });

  it('sin día u horas, devuelve un error', () => {
    expect(formToRange(form({ date: '' }))).toEqual({
      ok: false,
      error: 'Completá el día y las horas.',
    });
    expect(formToRange(form({ end: '9' })).ok).toBe(false);
  });
});
```

`Partial<TimeEntryForm>` hace opcionales todos los campos: la función `form()` arma un formulario
válido y cada test cambia solo lo que le importa. Es el mismo patrón que
`apps/web/src/test/fixtures.ts`.

</details>

## 2. Contrato (schemas Zod)

`packages/shared` define con Zod lo que viaja entre web y API, y de ahí salen los tipos:

```ts
export const timeEntrySchema = z.object({ /* … */ });
export type TimeEntry = z.infer<typeof timeEntrySchema>;
```

Un solo origen: si cambiás el schema, TypeScript marca todos los lugares de web y API que se
rompen. Los tests de esta capa (`schemas.test.ts`, `password.test.ts`) prueban qué acepta y qué
rechaza cada schema, con `parse` (tira error) y `safeParse` (devuelve `{ success }`).

### Ejercicio 2

En `packages/shared/src/schemas.test.ts`, agregá un caso que verifique que `roleSchema` rechaza
`'ADMIN'` en mayúsculas. Antes de correrlo, adiviná si pasa.

<details>
<summary>Solución</summary>

```ts
it('distingue mayúsculas', () => {
  expect(roleSchema.safeParse('ADMIN').success).toBe(false);
});
```

`z.enum` compara exacto, así que pasa.

</details>

## 3. Componentes y hooks

Los tests de componentes no miran el código, miran la pantalla, como un usuario:

- **Buscar** por rol y nombre accesible: `screen.getByRole('button', { name: 'Ingresar' })`,
  `getByLabelText('Email')`. Si no lo encontrás así, probablemente tampoco lo encuentra un lector
  de pantalla.
- `getBy…` falla si no está; `queryBy…` devuelve `null` (para afirmar que algo **no** está);
  `findBy…` espera a que aparezca (para cosas asíncronas).
- **Interactuar** con `userEvent.setup()` y `await user.click(…)` / `await user.type(…)`.
- **Aislar la red**: los componentes llaman a `apps/web/src/api/*`, y los tests reemplazan ese
  módulo con `vi.mock`. Nunca hay `fetch` real.

Ayudas del repo (`apps/web/src/test/`):

| Archivo | Qué da |
| --- | --- |
| `render.tsx` | `renderWithProviders(ui, { route, session })`: tema, sesión falsa y router. Muestra la ruta actual en `data-testid="location"` para afirmar redirecciones |
| `render.tsx` | `fakeSession()` y `userWith('admin' \| 'member' \| 'client')` |
| `fixtures.ts` | `task()`, `project()`, `fullClient()`… con datos válidos y `overrides` |
| `setup.ts` | Limpia el DOM y `localStorage` después de cada test |

Ejemplos para leer, en este orden:
1. `pages/auth/LoginPage.test.tsx`: formulario, error de la API, redirección.
2. `app/guards.test.tsx`: quién puede entrar a qué ruta.
3. `pages/tasks/board/useTaskBoard.test.ts`: un **hook** con `renderHook`, mock con `vi.hoisted`
   y cambios optimistas que vuelven atrás si la API falla.
4. `timer/TimerProvider.test.tsx`: contexto global.

### Ejercicio 3

`pages/time/TimeEntryList.tsx` no tiene tests. Creá `TimeEntryList.test.tsx` que verifique:

1. Muestra la duración (`1:30 h`) y el título de la tarea.
2. Con un registro que sigue corriendo (`endedAt: null`), la opción del menú dice
   "Pausalo para corregirlo" y está deshabilitada.
3. "Borrar" no borra hasta confirmar en el diálogo; al confirmar llama a `deleteTimeEntry` y a
   `onDeleted`.

Pista: `deleteTimeEntry` viene de `../../api/time`, mockealo. Un ítem de menú deshabilitado de MUI
tiene `aria-disabled="true"`.

<details>
<summary>Solución</summary>

```tsx
import type { TimeEntry } from '@duwoh/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { TimeEntryList } from './TimeEntryList';

const api = vi.hoisted(() => ({
  deleteTimeEntry: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock('../../api/time', () => api);

const entry = (overrides: Partial<TimeEntry> = {}): TimeEntry => ({
  id: '00000000-0000-4000-8000-0000000000e1',
  task: { id: '00000000-0000-4000-8000-0000000000a1', title: 'Armar la home' },
  project: { id: '00000000-0000-4000-8000-0000000000b1', name: 'Web', color: '#888' },
  user: { id: '00000000-0000-4000-8000-000000000001', name: 'Ana Pérez' },
  startedAt: '2026-12-09T12:00:00.000Z',
  endedAt: '2026-12-09T13:30:00.000Z',
  source: 'timer',
  note: null,
  seconds: 5400,
  ...overrides,
});

const setup = (e: TimeEntry) => {
  const onEdit = vi.fn<(entry: TimeEntry) => void>();
  const onDeleted = vi.fn<() => void>();
  renderWithProviders(
    <TimeEntryList entries={[e]} showUser showTask onEdit={onEdit} onDeleted={onDeleted} />,
  );
  return { user: userEvent.setup(), onEdit, onDeleted };
};

describe('TimeEntryList', () => {
  it('muestra la duración y la tarea', () => {
    setup(entry());
    expect(screen.getByText('1:30 h')).toBeInTheDocument();
    expect(screen.getByText(/Armar la home/)).toBeInTheDocument();
  });

  it('no deja corregir un registro que sigue corriendo', async () => {
    const { user, onEdit } = setup(entry({ endedAt: null }));
    await user.click(screen.getByRole('button', { name: 'Opciones del registro' }));
    const item = screen.getByRole('menuitem', { name: 'Pausalo para corregirlo' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('borra solo después de confirmar', async () => {
    const { user, onDeleted } = setup(entry());
    await user.click(screen.getByRole('button', { name: 'Opciones del registro' }));
    await user.click(screen.getByRole('menuitem', { name: 'Borrar' }));
    expect(api.deleteTimeEntry).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    expect(api.deleteTimeEntry).toHaveBeenCalledWith(entry().id);
    expect(onDeleted).toHaveBeenCalled();
  });
});
```

`vi.hoisted` es necesario porque Vitest sube los `vi.mock` arriba de todo el archivo: sin él, la
variable `api` todavía no existiría cuando se arma el mock.

</details>

## 4. API

Los tests de la API levantan la app de Fastify **sin abrir un puerto** y le mandan requests con
`app.inject()`. Corren contra la base `duwoh_test` real (con migraciones), así que prueban SQL,
permisos y respuestas juntos.

Cómo está armado (`apps/api/test/`):

| Archivo | Qué hace |
| --- | --- |
| `global-setup.ts` | Una vez por corrida: aplica las migraciones en la base de tests |
| `test-database-url.ts` | Se niega a correr si la URL no termina en `_test` (protege tu base de desarrollo) |
| `helpers.ts` | `useTestDb()`: vacía todas las tablas antes de cada test. `buildTestApp()`: app con config de tests |
| `auth-helpers.ts` | `createUser`, `login`, `cookiesOf`, `createTestClock` (reloj que avanzás a mano) y `createFakeMailer` (guarda los mails en vez de mandarlos) |
| `resource-helpers.ts` | `setupTeam()`: dos admins (Martin, Ema) y dos members (Brenda, Aure) **con sesión iniciada**, listos para `s.brenda.get(…)`. `insertClient`, `insertProject`, `insertTask` |
| `endpoints.ts` | `ALL_ENDPOINTS` y un escenario fijo para los tests de permisos |

La app recibe sus dependencias desde afuera (`buildApp({ db, clock, mailer, images })`). Eso es
**inyección de dependencias**: en producción van el reloj real y Resend; en los tests, el reloj
falso y el mailer falso. Por eso un test puede "esperar 30 minutos" en un milisegundo
(`time.test.ts`, función `advance`).

Ejemplos para leer, en este orden:
1. `routes/auth.session.test.ts`: login, cookies y errores.
2. `routes/resources.permissions.test.ts`: la regla 1 de AGENTS.md en acción. Con `it.each`
   recorre **todos** los endpoints y verifica 401 sin sesión, 403 para member donde es solo
   admin, y 404 fuera de sus proyectos. Si agregás un endpoint, va en `ALL_ENDPOINTS`.
3. `routes/time.test.ts`: reloj falso, concurrencia (`Promise.all` con tres plays) y lectura
   directa de la base con Drizzle para verificar lo que quedó guardado.

### Ejercicio 4

Escribí un test que demuestre que el cronómetro es **por persona**: Brenda inicia el cronómetro
en una tarea, Aure intenta pausar, y Aure recibe `409 NO_RUNNING_TIMER` mientras el de Brenda
sigue corriendo.

Creá `apps/api/src/routes/practice.test.ts` (borralo después o dejalo si te sirve) y corré:

```bash
npm test -w @duwoh/api -- practice
```

<details>
<summary>Solución</summary>

```ts
import type { TimerResponse } from '@duwoh/shared';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../test/helpers.js';
import { insertProject, insertTask, setupTeam } from '../../test/resource-helpers.js';

const database = useTestDb();
const db = () => database.db;

describe('práctica: cronómetro por persona', () => {
  it('pausar solo afecta al cronómetro propio', async () => {
    const s = await setupTeam(db());
    const project = await insertProject(db(), {
      name: 'SEO',
      members: [s.users.brenda.id, s.users.aure.id],
    });
    const task = await insertTask(db(), { projectId: project.id, createdBy: s.users.martin.id });

    const start = await s.brenda.post(`/tasks/${task.id}/timer/start`);
    expect(start.statusCode).toBe(200);

    const pause = await s.aure.post('/timer/pause');
    expect(pause.statusCode).toBe(409);
    expect(pause.json()).toMatchObject({ error: { code: 'NO_RUNNING_TIMER' } });

    const timer = (await s.brenda.get('/timer')).json() as TimerResponse;
    expect(timer.entry?.task.id).toBe(task.id);
    expect(timer.entry?.endedAt).toBeNull();
  });
});
```

`useTestDb()` se llama una vez, afuera del `describe`: registra el `beforeEach` que vacía las
tablas. Por eso cada test arma su propio escenario desde cero.

</details>

## 5. E2E (lo que falta)

Hoy nada prueba web y API **juntas** en un navegador. Las capas 3 y 4 cubren cada lado por
separado, pero no detectan, por ejemplo, una cookie que el navegador no guarda o un `VITE_API_URL`
mal configurado (los dos problemas del deploy).

La herramienta estándar es **Playwright**. Un primer test útil sería: login → abrir un proyecto →
abrir una tarea → play/pausa → ver el tiempo en la tarjeta. Agregarlo requiere una spec nueva en
`specs/` (regla 6 de AGENTS.md), porque suma dependencias y un job de CI.

## Checklist antes de dar algo por probado

- [ ] ¿Hay un test por cada comportamiento que importa, con nombre que lo explica?
- [ ] ¿Rompiste el código a propósito y el test falló?
- [ ] ¿El test de la API cubre los permisos (401, 403, 404)?
- [ ] ¿Los tests de componentes buscan por rol y texto, no por clases CSS?
- [ ] `npm run lint && npm run typecheck && npm test` en verde.
