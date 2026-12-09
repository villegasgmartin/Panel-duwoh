---
id: 011-deploy
autor: martin
estado: in-progress       # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/000-fundaciones, specs/002-api-base, specs/003-api-auth, specs/009-ci, specs/010-tareas-colaboracion
pr: "chore: deploy en Railway y Vercel"
---

# Deploy — API y Postgres en Railway, front en Vercel

## Objetivo

Tener el panel funcionando en producción:

- **API + Postgres** en Railway, en `api.duwohdevelopers.com`.
- **Front** en Vercel, en `panel.duwohdevelopers.com`.

Cada push a `main` con el CI en verde despliega solo, y las migraciones se aplican antes de que la versión nueva reciba tráfico.

## Contexto

Casi todo lo que el deploy necesita ya está hecho:

- **API (spec 002):**
  - `build`, `start` y `db:migrate` existen.
  - El puerto sale de `PORT`, y escucha en `0.0.0.0`.
  - Cierra ordenado con `SIGTERM`.
  - `GET /health` responde.
  - Las variables de entorno se validan con Zod al arrancar.
- **Sesión (spec 003):**
  - Cookies `httpOnly`, `Secure` en producción y `SameSite=Lax`.
  - Verificación de `Origin`.
  - `TRUST_PROXY_HOPS` para la IP real detrás del proxy.
- **Front (spec 006):** el `vercel.json` de la raíz ya define el install, el build, la carpeta de salida, el rewrite de la SPA a `index.html` y el caché de `/assets`.
- **CI (spec 009):** lint, tipos, tests y build en cada PR y en `main`.

Lo que falta:

- Que los scripts de base corran en producción sin dependencias de desarrollo.
- La configuración de Railway como código.
- Los dominios.
- Las variables de entorno de producción.
- El primer admin.
- Una guía paso a paso para hacerlo y repetirlo.

## Decisiones

**Mismo dominio raíz, obligatorio.** Front y API comparten `duwohdevelopers.com`, así las cookies `SameSite=Lax` viajan sin `SameSite=None` (spec 000). Consecuencias:

- Las URLs por defecto `*.up.railway.app` y `*.vercel.app` **no sirven para iniciar sesión**: son dominios de otro sitio, y además `WEB_ORIGIN` no los acepta.
- Los dominios propios se configuran **antes** de la primera prueba.
- Los previews de Vercel muestran la pantalla de login pero no pueden entrar. Eso es esperado y no se resuelve en esta spec.

**Cookies host-only.** `COOKIE_DOMAIN` queda **vacío** en producción:

- La cookie queda atada a `api.duwohdevelopers.com`.
- El navegador igual la manda en los `fetch` desde `panel.` porque es el mismo sitio.
- Ponerle `.duwohdevelopers.com` la expondría a cualquier otro subdominio sin necesidad.
- Se corrige el comentario de `.env.example`, que hoy sugiere lo contrario.

**Railway configurado como código.** Un `railway.json` en la raíz:

| Campo | Valor |
| --- | --- |
| Builder | Railpack (Node según `engines`: ≥ 22.9) |
| Build | `npm run build -w @duwoh/api` (Railpack ya corre `npm ci` antes) |
| Pre-deploy | `npm run db:migrate:prod -w @duwoh/api` |
| Start | `npm run start -w @duwoh/api` |
| Healthcheck | `/health`, timeout 60 s |
| Restart | `ON_FAILURE`, hasta 5 reintentos |
| Watch paths | `apps/api/**`, `packages/shared/**`, `package*.json`, `railway.json` |

- **Pre-deploy:** si la migración falla, el deploy se corta y sigue la versión anterior. Nunca queda la API nueva con una base vieja.
- **Watch paths:** un cambio solo del front no redespliega la API.

**Scripts de producción sin `tsx`.**

- `tsx` es dependencia de desarrollo. Se agregan dos scripts que usan el JS compilado:
  - `db:migrate:prod` = `node dist/scripts/migrate.js`.
  - `db:seed:prod` = `node dist/scripts/seed.js`.
- `MIGRATIONS_FOLDER` ya resuelve la misma ruta desde `src/` y desde `dist/`.

**Deploy solo con el CI en verde.**

- **Railway:** el servicio se conecta a `main` con la opción *Wait for CI*.
- **Vercel:** la producción sale de `main`, y los PRs generan previews.
- Ningún deploy se dispara a mano desde una máquina local.

**Vercel no se toca, salvo una cosa.** `vercel.json` ya está. Solo se agrega `ignoreCommand`, para no rebuildear el front cuando el cambio es solo de la API o de specs. Compara contra el último deploy exitoso (`VERCEL_GIT_PREVIOUS_SHA`), no contra el commit anterior: con merges, `HEAD^` no refleja lo que cambió desde el último deploy. Si no hay deploy previo o ese commit no está en el clon, construye:

```
[ -n "$VERCEL_GIT_PREVIOUS_SHA" ] && git cat-file -e "$VERCEL_GIT_PREVIOUS_SHA^{commit}" 2>/dev/null && git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- apps/web packages/shared package.json package-lock.json vercel.json
```

**Primer admin.** El seed es idempotente y no pisa contraseñas (spec 003). Se corre una sola vez:

1. Se cargan las `SEED_ADMIN_*` en el servicio de Railway.
2. Se ejecuta `npm run db:seed:prod -w @duwoh/api` con `railway ssh`, dentro del contenedor.
3. Se **borran** esas variables.

Así la contraseña inicial no vive en la configuración del servicio. Cada admin la cambia después desde "Olvidé mi contraseña".

**Base de datos.**

- Postgres 16 de Railway en el mismo proyecto.
- La API usa la URL **interna**: `DATABASE_URL=${{Postgres.DATABASE_URL}}`.
- La URL pública no se usa en ninguna variable de la API.
- Se activan los backups diarios del volumen de Railway.

## Variables de entorno

**Railway (servicio API):**

| Variable | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `API_URL` | `https://api.duwohdevelopers.com` |
| `WEB_ORIGIN` | `https://panel.duwohdevelopers.com` |
| `COOKIE_DOMAIN` | vacía (no se define) |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referencia interna) |
| `JWT_ACCESS_SECRET` | nueva, `openssl rand -base64 48`; distinta de la local |
| `TRUST_PROXY_HOPS` | `1` |
| `RESEND_API_KEY` | key de producción de Resend |
| `EMAIL_FROM` | `Panel Duwoh <no-reply@duwohdevelopers.com>` (dominio verificado en Resend) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | las tres, o ninguna para dejar la subida apagada |
| `PORT` | la inyecta Railway; no se define |

**Vercel (proyecto web, entorno Production):**

| Variable | Valor |
| --- | --- |
| `VITE_API_URL` | `https://api.duwohdevelopers.com` |

Ninguna variable de producción se commitea ni se copia a `.env` local.

## DNS

En el proveedor de `duwohdevelopers.com`:

| Registro | Nombre | Destino |
| --- | --- | --- |
| CNAME | `api` | el que indique Railway al agregar el dominio custom |
| CNAME | `panel` | `cname.vercel-dns.com` (o el que indique Vercel) |
| TXT | los que pidan Railway, Vercel y Resend | verificación de dominio |

Los certificados HTTPS los emiten Railway y Vercel solos.

## Cambios en el repo

- `railway.json` en la raíz, con lo de la tabla de arriba.
- `apps/api/package.json`: se agregan `db:migrate:prod` y `db:seed:prod`.
- `vercel.json`: se agrega `ignoreCommand`.
- `.env.example`: se corrige el comentario de `COOKIE_DOMAIN` y se nombran las variables de producción.
- `docs/deploy.md`: la guía paso a paso.
  - Crear el proyecto en Railway con Postgres, conectar el repo y cargar las variables.
  - Dominios y DNS.
  - Vercel.
  - Resend.
  - Seed del admin.
  - La prueba de humo.
  - Cómo volver atrás: redeploy de la versión anterior desde cada panel.
  - Qué hacer si una migración falla.
- `README.md`: link a `docs/deploy.md`.

No se agregan dependencias ni cambia código de la aplicación.

## Prueba de humo (en producción)

1. `GET https://api.duwohdevelopers.com/health` responde `200`.
2. Abrir `https://panel.duwohdevelopers.com/tareas` directo (sin pasar por `/`): carga la SPA.
3. Login con el admin del seed. Recargar: la sesión sigue.
4. "Olvidé mi contraseña" llega por email desde `no-reply@duwohdevelopers.com`.
5. Crear un cliente, un proyecto y una tarea. Comentar. Correr el cronómetro un minuto y pausarlo.
6. Si Cloudinary está configurado: subir una imagen a la tarea y verla.
7. Invitar a un member. Aceptar la invitación en otra ventana privada. Verificar que no ve Usuarios ni Tiempo.
8. Logout: volver atrás no muestra datos.
9. Hacer un push trivial a `main`. Railway espera al CI, migra y responde sin cortar sesiones.

## Criterios de aceptación

- [x] `railway.json`, los scripts `:prod`, `ignoreCommand` y `docs/deploy.md` en el repo. Lint, tipos, tests y build en verde.
- [x] `npm run build -w @duwoh/api && npm run db:migrate:prod -w @duwoh/api` funciona en local contra la base de Docker, sin `tsx`.
- [ ] API y Postgres en Railway, en `api.duwohdevelopers.com` con HTTPS.
- [ ] Front en Vercel, en `panel.duwohdevelopers.com` con HTTPS.
- [ ] Las variables de producción cargadas según las tablas. Ningún secreto en el repo.
- [ ] Un deploy con una migración nueva la aplica en el pre-deploy. Si falla, la versión anterior sigue sirviendo.
- [ ] Los backups de Postgres están activos.
- [ ] La prueba de humo completa pasa.

## Fuera de alcance

- Login desde los previews de Vercel (necesitaría `SameSite=None` o un proxy).
- Entorno de staging separado.
- Monitoreo y alertas externas (Sentry, uptime). Queda para otra spec.
- Google OAuth (spec 004, en pausa).

## Riesgos

- **Probar con los dominios por defecto:** el login falla sin un error claro. La guía lo avisa en el primer paso.
- **Resend sin el dominio verificado:** la API arranca, pero los emails rebotan. Se verifica antes del primer deploy.
- **`JWT_ACCESS_SECRET` filtrado o compartido con local:** se genera uno nuevo solo para producción. Rotarlo cierra todas las sesiones, y eso es aceptable.
