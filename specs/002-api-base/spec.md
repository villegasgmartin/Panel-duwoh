---
id: 002-api-base
autor: martin
estado: done            # draft → approved → in-progress → done
fecha: 2026-11-26
depende-de: specs/000-fundaciones/spec.md
pr: "feat(api): base"   # PR 2 de la spec 000
---

# API base — Fastify, Drizzle, entorno, `/health`, `users` y seed de admins

## Objetivo

Reemplazar el esqueleto actual de `apps/api` por una API que arranca de verdad:

- servidor Fastify con formato de errores único;
- configuración validada al arrancar;
- conexión a Postgres con Drizzle y migraciones versionadas;
- tabla `users`;
- seed de los dos admins;
- `GET /health`.

Es la base sobre la que se montan auth (PR 3), Google (PR 4) y los recursos (PR 5).

## Alcance

### 1. Dependencias de `apps/api`

- **Servidor:** `fastify` (v5), `@fastify/cors`, `@fastify/helmet`.
- **Base de datos:** `drizzle-orm`, `postgres` (driver postgres.js); `drizzle-kit` como dependencia de desarrollo.
- **Contraseñas:** `@node-rs/argon2`, que trae binarios precompilados y no necesita scripts de instalación. `@zxcvbn-ts/core` y sus diccionarios van en `packages/shared`.
- **Validación:** `zod` (vía `@duwoh/shared`).

### 2. Estructura

```
apps/api/
├── drizzle/                 ← migraciones SQL generadas (versionadas en git)
├── drizzle.config.ts
├── src/
│   ├── app.ts               ← buildApp(deps): arma Fastify sin escuchar (para tests con inject)
│   ├── server.ts            ← lee el entorno, conecta la base, escucha, apagado ordenado
│   ├── config/env.ts        ← schema Zod del entorno
│   ├── db/
│   │   ├── client.ts        ← conexión postgres.js + instancia Drizzle
│   │   ├── schema/users.ts
│   │   ├── migrate.ts       ← aplica las migraciones (script db:migrate)
│   │   └── seed.ts          ← crea los admins (script db:seed)
│   ├── lib/password.ts      ← hash y verificación Argon2id
│   ├── plugins/errors.ts    ← errores y 404 con forma { error: { code, message } }
│   └── routes/health.ts
├── test/                    ← setup de la base de tests
└── vitest.config.ts
```

### 3. Configuración por entorno

Schema Zod en `src/config/env.ts`. **Solo exige las variables que usa este PR**; las de JWT, Google y Resend se suman al schema en sus PRs.

| Variable | Regla |
| --- | --- |
| `NODE_ENV` | `development` · `test` · `production`. Por defecto `development` |
| `API_PORT` | Número. Si falta, usa `PORT` (lo inyecta Railway). Por defecto `3000` |
| `API_URL` | URL |
| `WEB_ORIGIN` | URL, sin barra final |
| `COOKIE_DOMAIN` | Opcional |
| `DATABASE_URL` | URL `postgres://` o `postgresql://` |

- Si falta o es inválida alguna variable, la API **no arranca**, sale con código 1 y muestra cuáles fallaron y por qué. Nunca muestra los valores.
- El script `db:seed` valida además las suyas: `SEED_ADMIN_{1,2}_{NAME,EMAIL,PASSWORD}`.
- Los tests usan `DATABASE_URL_TEST`, que tiene que terminar en `_test`. Si no, los tests se niegan a correr, para no borrar la base de desarrollo por error.

### 4. Servidor

- `buildApp()` registra:
  - **helmet** con valores por defecto;
  - **CORS** solo para `WEB_ORIGIN`, con `credentials: true`;
  - el manejador de errores;
  - las rutas.
- **Errores:**
  - todo error sale como `{ error: { code, message } }`;
  - validación → `400 VALIDATION_ERROR`;
  - ruta inexistente → `404 NOT_FOUND`;
  - error no previsto → `500 INTERNAL_ERROR` con mensaje genérico (el detalle va al log, no a la respuesta).
- **Logs:** el logger de Fastify (pino), con *redaction* de `password`, `authorization`, `cookie` y `set-cookie`. En desarrollo, salida legible.
- **Arranque y apagado:** escucha en `0.0.0.0`. Con `SIGTERM`/`SIGINT` cierra el servidor y la conexión a la base antes de salir (Railway).

### 5. `GET /health`

- Público.
- `200 { status: 'ok', db: 'ok' }` si un `SELECT 1` responde.
- `503 { status: 'error', db: 'error' }` si la base no responde. No expone el error.

### 6. Tabla `users`

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `email` | `text` | Se guarda normalizado (minúsculas, sin espacios). Índice único |
| `name` | `text` | |
| `password_hash` | `text` nullable | Null si solo entra con Google |
| `google_sub` | `text` nullable | Índice único |
| `role` | enum `user_role` (`admin`, `member`) | Sumar `client` después es un `ALTER TYPE … ADD VALUE`, sin rediseñar la tabla |
| `is_active` | `boolean` | Por defecto `true` |
| `created_at`, `updated_at` | `timestamptz` | Por defecto `now()`. `updated_at` lo actualiza la aplicación |

- Las migraciones se generan con `drizzle-kit generate` y se commitean en `apps/api/drizzle/`.
- **Nunca** se usa `drizzle-kit push` contra una base compartida o de producción.

### 7. Contraseñas (`src/lib/password.ts`)

- Argon2id con los parámetros mínimos de OWASP: `memoryCost` 19456 KiB, `timeCost` 2, `parallelism` 1.
- `hashPassword()` y `verifyPassword()`.
- La política (mínimo 12 caracteres y zxcvbn ≥ 3) va en `packages/shared` como `passwordSchema` + `checkPasswordStrength()`, para que el front la reuse en el PR 6. En este PR la usa el seed.

Va en este PR (y no en el 3) porque el seed necesita hashear las contraseñas de los admins.

### 8. Seed (`npm run db:seed`)

- Crea o actualiza los dos admins a partir de `SEED_ADMIN_1_*` y `SEED_ADMIN_2_*`.
- **Idempotente.** Si el email ya existe, se asegura de que sea `admin` y esté activo, y **no** cambia su contraseña. Correrlo dos veces no duplica nada.
- Rechaza contraseñas que no cumplan la política.
- No loguea contraseñas ni hashes.

### 9. Scripts

| Dónde | Script | Qué hace |
| --- | --- | --- |
| `apps/api` | `dev` | `tsx watch` (ya existe) |
| `apps/api` | `build` | Compila a `dist/` con `tsc` |
| `apps/api` | `start` | `node dist/server.js` (producción) |
| `apps/api` | `db:generate` | `drizzle-kit generate` |
| `apps/api` | `db:migrate` | Aplica migraciones (también lo usa Railway en el PR 8) |
| `apps/api` | `db:seed` | Seed de admins |
| raíz | `db:migrate`, `db:seed` | Delegan en `apps/api` (dejan de fallar con el aviso del PR 1) |

`npm run dev` en la raíz aplica las migraciones antes de levantar la API.

### 10. Tests (Vitest, contra `DATABASE_URL_TEST` del Postgres de Docker)

- Antes de la suite se aplican las migraciones a la base de tests. Cada test limpia lo que creó.
- **Entorno:**
  - falta `DATABASE_URL` → error que la nombra;
  - `WEB_ORIGIN` inválida → error que la nombra;
  - los valores no aparecen en el mensaje.
- **`/health`:** `200` con base disponible; `503` con la base caída (simulada).
- **Errores:**
  - ruta inexistente → `404` con forma `{ error: { code, message } }`;
  - error interno → `500` sin detalle en la respuesta.
- **CORS:** acepta `WEB_ORIGIN` y no devuelve cabeceras CORS para otro origen.
- **Contraseñas:**
  - el hash empieza con `$argon2id$` y lleva los parámetros configurados;
  - verifica la contraseña correcta y rechaza una incorrecta;
  - la política rechaza contraseñas de menos de 12 caracteres y las débiles.
- **`users`:** el email es único sin importar mayúsculas.
- **Seed:**
  - crea los dos admins;
  - correrlo dos veces no duplica;
  - no pisa la contraseña de un usuario existente;
  - rechaza una contraseña débil.

## Fuera de alcance

- Login, sesiones, cookies, JWT, recupero, límite de intentos (PR 3).
- Google (PR 4).
- Tablas y endpoints de clientes, proyectos y tareas (PR 5).
- Deploy en Railway (PR 8). Este PR deja listos `build`, `start` y `db:migrate`, que es lo que el deploy necesita.

## Criterios de aceptación

- [ ] `npm run dev` levanta Postgres, aplica migraciones, levanta la API y `GET http://localhost:3000/health` responde `200`.
- [ ] Sin `DATABASE_URL` (u otra variable obligatoria), la API no arranca y dice cuál falta.
- [ ] `npm run db:seed` crea a Martin y Ema como admins; correrlo de nuevo no cambia nada.
- [ ] La tabla `users` existe vía migración versionada en `apps/api/drizzle/`.
- [ ] Errores con forma `{ error: { code, message } }` en todos los casos.
- [ ] `npm run build -w @duwoh/api` y luego `npm run start -w @duwoh/api` levantan la API compilada con Node, sin tsx.
- [ ] Ninguna credencial en el código; las variables nuevas están en `.env.example`.
- [ ] Lint, typecheck y tests en verde.
