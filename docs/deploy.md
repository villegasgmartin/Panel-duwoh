# Deploy

API y Postgres en **Railway** (`api.duwohdevelopers.com`) y front en **Vercel** (`panel.duwohdevelopers.com`).
Las decisiones están en la [spec 011](../specs/011-deploy/spec.md).

> **Antes de probar el login, los dominios propios tienen que estar andando.**
> Con `*.up.railway.app` o `*.vercel.app` la sesión no funciona: las cookies necesitan que front y API compartan `duwohdevelopers.com`.

## Qué hace cada plataforma sola

- **Railway**, a partir de [`railway.json`](../railway.json):
  - Compila la API.
  - Aplica las migraciones en el *pre-deploy*. Si una falla, el deploy se corta y sigue la versión anterior.
  - Arranca la API y espera a que `/health` responda antes de mandarle tráfico.
  - Solo redespliega si cambió `apps/api`, `packages/shared` o las dependencias.
- **Vercel**, a partir de [`vercel.json`](../vercel.json):
  - Compila el front y sirve la SPA.
  - Saltea el build si desde el último deploy exitoso no cambió el front, `packages/shared` ni las dependencias. El primer deploy siempre construye.

## 1. Preparar lo externo

1. **Resend:**
   - Agregar el dominio `duwohdevelopers.com` y cargar en el DNS los registros que pida.
   - Esperar a que figure como *Verified*.
   - Crear una API key de producción.
2. **Cloudinary (opcional):** copiar `Cloud name`, `API Key` y `API Secret` desde Settings → API Keys.
3. **Secreto de JWT:** generar uno nuevo, solo para producción.

   ```bash
   openssl rand -base64 48
   ```

## 2. Railway: Postgres y API

1. **Crear el proyecto:** New Project → **Deploy PostgreSQL**. Queda un servicio `Postgres`.
2. **Agregar la API:** en el mismo proyecto, **New → GitHub Repo** → este repo.
   - Root directory: la raíz; no cambiarla.
   - Railway lee `railway.json` solo.
3. **Settings del servicio API:**
   - **Source → Branch:** `main`, con **Wait for CI** activado. Solo despliega si el CI pasó.
   - **Networking → Custom Domain:** `api.duwohdevelopers.com`. Railway muestra el CNAME que hay que cargar en el DNS (paso 4).
4. **Variables** del servicio API:

   | Variable | Valor |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `API_URL` | `https://api.duwohdevelopers.com` |
   | `WEB_ORIGIN` | `https://panel.duwohdevelopers.com` |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (la referencia interna, no la pública) |
   | `JWT_ACCESS_SECRET` | el generado en el paso 1 |
   | `TRUST_PROXY_HOPS` | `1` |
   | `RESEND_API_KEY` | la key de producción |
   | `EMAIL_FROM` | `Panel Duwoh <no-reply@duwohdevelopers.com>` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | las tres, o ninguna |

   - `COOKIE_DOMAIN` y `PORT` **no se definen**: Railway inyecta `PORT`.
   - Si falta o está mal una variable, la API no arranca, y el log de deploy dice cuál y por qué.
5. **Backups:** en el servicio `Postgres` → **Backups**, activar los diarios.

## 3. Vercel: front

1. **Add New → Project** → este repo.
   - Framework: *Other*.
   - Root directory: la raíz.
   - El resto sale de `vercel.json`.
2. **Variables** de entorno, en *Production*: `VITE_API_URL` = `https://api.duwohdevelopers.com`.
   - **No** definir `NODE_ENV` en Vercel. El install ya fuerza las dependencias de desarrollo (`--include=dev`), que son las que compilan el front, y Vite arma el build de producción solo.
3. **Domains:** agregar `panel.duwohdevelopers.com`.

## 4. DNS

En el proveedor de `duwohdevelopers.com`:

| Tipo | Nombre | Destino |
| --- | --- | --- |
| CNAME | `api` | el que mostró Railway |
| CNAME | `panel` | el que mostró Vercel (normalmente `cname.vercel-dns.com`) |
| TXT / MX | los de Resend y, si los piden, los de Railway y Vercel | verificación |

Esperar a que los dos dominios figuren con certificado HTTPS en cada panel.

## 5. Primer admin

El seed crea los admins que falten y no pisa contraseñas. Se corre **una sola vez**:

1. **Cargar las variables:** en el servicio API, agregar `SEED_ADMIN_1_NAME`, `SEED_ADMIN_1_EMAIL` y `SEED_ADMIN_1_PASSWORD`, y las `_2_` si hace falta.
   - Railway redespliega solo; esperar a que termine.
2. **Correr el seed dentro del contenedor:** desde una terminal con la [CLI de Railway](https://docs.railway.com/guides/cli) logueada y vinculada al proyecto (`railway link`):

   ```bash
   railway ssh --service <nombre-del-servicio-de-la-api>
   ```

   y adentro:

   ```bash
   npm run db:seed:prod -w @duwoh/api
   ```

3. **Borrar las `SEED_ADMIN_*`** del servicio.
4. **Cambiar la contraseña:** cada admin entra y la cambia con "Olvidé mi contraseña". Así también se prueba el email.

## 6. Prueba de humo

1. **API viva:** `https://api.duwohdevelopers.com/health` responde `200`.
2. **SPA directa:** `https://panel.duwohdevelopers.com/tareas`, abierta directo, carga la SPA.
3. **Sesión:** login con el admin, recargar, y la sesión sigue.
4. **Email:** "Olvidé mi contraseña" llega desde `no-reply@duwohdevelopers.com`.
5. **Flujo básico:** crear un cliente, un proyecto y una tarea. Comentar. Correr el cronómetro un minuto y pausarlo. Verlo en **Tiempo**.
6. **Imágenes:** con Cloudinary configurado, subir una imagen a la tarea.
7. **Permisos de member:** invitar a un member y aceptar en una ventana privada. No ve Usuarios ni Tiempo.
8. **Logout:** volver atrás no muestra datos.
9. **Deploy automático:** un push trivial a `main`. Railway espera al CI, migra y responde sin cortar sesiones.

## Volver atrás

- **API:** Railway → Deployments → el deploy anterior → **Redeploy**.
- **Front:** Vercel → Deployments → el anterior → **Promote to Production**.

Ojo con las migraciones: volver atrás el código **no** revierte la base.

- Las migraciones tienen que ser compatibles con la versión anterior: agregar antes que renombrar o borrar.
- Si hace falta deshacer una, se escribe una migración nueva que la revierta.

## Si falla una migración en el deploy

- El pre-deploy corta el deploy y sigue sirviendo la versión anterior.
- El error está en el log del deploy, en la sección *Pre-deploy*.
- Se corrige con una migración nueva, en un PR. Nunca se edita una migración ya aplicada, y nunca `drizzle-kit push` contra producción.

## Previews de Vercel

- Los PRs generan una URL `*.vercel.app` que muestra la pantalla de login, pero **no permite entrar**: es otro sitio y la API no lo acepta como origen.
- Sirven para revisar cambios visuales que no necesitan sesión.
