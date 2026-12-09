---
id: 003-api-auth
autor: martin
estado: in-progress         # draft → approved → in-progress → done
fecha: 2026-12-09
depende-de: specs/002-api-base/spec.md
pr: "feat(api): auth"   # PR 3 de la spec 000
---

# API auth — login, sesiones, logout, recupero de contraseña y límite de intentos

## Objetivo

Que un usuario registrado pueda iniciar sesión con email y contraseña y usar la API con una sesión segura.

- La sesión dura como máximo **8 horas** desde el login.
- Se renueva con un refresh token **rotativo**.
- Se puede cerrar con logout.
- La contraseña se puede recuperar por email.
- Login y recupero tienen **límite de intentos**.

Este PR deja listo el mecanismo de autenticación que usan las rutas de Google (PR 4) y las de recursos (PR 5).

Implementa lo definido en la spec 000, puntos 3 (Autenticación), 4 (tablas `sessions` y `password_reset_tokens`) y 7 (tests de auth).

## Alcance

### 1. Endpoints

Todos los errores salen con forma `{ error: { code, message } }`. Los cuerpos se validan con schemas de `packages/shared`; si no cumplen, responden `400 VALIDATION_ERROR`.

| Método y ruta | Acceso | Respuesta OK |
| --- | --- | --- |
| `POST /auth/login` | Público | `200 { user }` + cookies |
| `POST /auth/refresh` | Cookie de refresh | `200 { user }` + cookies nuevas |
| `POST /auth/logout` | Cualquiera (idempotente) | `204` + borra cookies |
| `POST /auth/forgot-password` | Público | `202`, siempre la misma respuesta |
| `POST /auth/reset-password` | Público (token) | `204` |
| `GET /me` | Sesión | `200 { user }` |
| `PATCH /me/password` | Sesión | `204` |

`user` es siempre `{ id, email, name, role }`. Nunca incluye `password_hash` ni `google_sub`.

### 2. Sesión

**Login (`POST /auth/login`, cuerpo `{ email, password }`)**

- Si el email no existe, la contraseña no coincide, el usuario está inactivo o no tiene contraseña (solo usa Google), responde siempre `401 INVALID_CREDENTIALS` con el mismo mensaje.
- Si el email no existe, igual se verifica contra un hash de relleno, para que el tiempo de respuesta no revele qué cuentas existen.
- Si es correcto:
  - crea una fila en `sessions` con `expires_at` = ahora + 8 h, `user_agent` e `ip`;
  - emite las dos cookies.

**Cookies**

| Cookie | Contenido | `Path` | Vida |
| --- | --- | --- | --- |
| `duwoh_access` | JWT HS256 firmado con `JWT_ACCESS_SECRET`: `sub` (user id), `sid` (session id), `exp` | `/` | 15 min, sin pasar del fin de la sesión |
| `duwoh_refresh` | `<sessionId>.<secreto>` (32 bytes aleatorios, base64url) | `/auth` | Hasta el `expires_at` de la sesión |

- Las dos van con `HttpOnly`, `SameSite=Lax` y `Domain=COOKIE_DOMAIN` si está definido.
- `Secure` va solo en producción: en local la API corre en `http://`.
- El refresh token se guarda **hasheado con SHA-256**. No hace falta Argon2 porque tiene 256 bits aleatorios y no se puede adivinar.

**Autenticación de cada request**

- Un `preHandler` (`app.authenticate`) verifica el JWT.
- Después busca en una sola consulta la sesión (no revocada, no vencida) y el usuario (activo).
- Si algo falla: `401 UNAUTHENTICATED`.
- Deja `request.auth = { userId, role, sessionId }`.
- Consultar la base en cada request hace que el **logout, la desactivación y el vencimiento de las 8 h corten al instante**, sin esperar a que venza el JWT de 15 min.

**Refresh (`POST /auth/refresh`)**

- Busca la sesión por el `sessionId` del token y compara el hash.
- Si coincide con el hash vigente, **rota**:
  - genera un secreto nuevo;
  - guarda el hash anterior en `previous_refresh_token_hash` y anota `rotated_at`;
  - actualiza `last_used_at`;
  - emite cookies nuevas.
- **Nunca** extiende `expires_at`: a las 8 h del login hay que volver a entrar.
- **Reuso:** si el token coincide con `previous_refresh_token_hash` y la rotación fue hace 30 s o más, se asume robo:
  - se revocan **todas** las sesiones del usuario;
  - responde `401 SESSION_REVOKED`.
- **Ventana de gracia de 30 s:** si el token coincide con `previous_refresh_token_hash` y la rotación fue hace menos de 30 s, responde `401 SESSION_STALE` **sin revocar**. Cubre el caso de dos pestañas que refrescan a la vez: la que pierde vuelve a intentar con la cookie nueva.
- **Ni el vigente ni el anterior** (un token de dos o más rotaciones atrás, que llega cuando varias pestañas refrescan juntas, o un secreto inventado): `401 SESSION_STALE` **sin revocar y sin borrar cookies**. No alcanza para afirmar un robo, y revocar acá dejaría que cualquiera con un id de sesión cierre todas las sesiones de otro.
- Si la sesión venció, está revocada o el usuario está inactivo: `401` y borra las cookies.

**Logout (`POST /auth/logout`)**

- Revoca la sesión que identifique el access token o, si este venció, el refresh token.
- Siempre responde `204` y borra las cookies, aunque no haya sesión.

**Cambio de contraseña (`PATCH /me/password`, cuerpo `{ currentPassword, newPassword }`)**

- Exige la contraseña actual. Si es una cuenta de Google (ver abajo), responde `400 GOOGLE_ACCOUNT`.
- Límite: 5 intentos con la contraseña actual equivocada cada 15 min por usuario (ver punto 4).
- La nueva tiene que cumplir la política (`passwordSchema` + `checkPasswordStrength` con email y nombre como datos del usuario). Si no, `400 WEAK_PASSWORD` con los problemas.
- Revoca las **demás** sesiones del usuario y mantiene la actual.

**Helper para el PR 5:** `revokeAllSessions(db, userId)`, que va a usar la desactivación de usuarios.

**Cuentas de Google.** Una cuenta es de Google si no tiene `password_hash`. Esas cuentas entran solo con Google (PR 4) y no tienen contraseña que cambiar ni recuperar:

- login con contraseña: `401 INVALID_CREDENTIALS`, como cualquier credencial inválida;
- cambio de contraseña: `400 GOOGLE_ACCOUNT`;
- recupero: no se manda email (la respuesta es la misma `202` de siempre).

### 3. Recupero de contraseña

**Pedido (`POST /auth/forgot-password`, cuerpo `{ email }`)**

- Responde siempre `202` con el mismo cuerpo, exista o no el email.
- Si el usuario existe, está activo y no es una cuenta de Google:
  - invalida sus tokens anteriores sin usar;
  - crea uno nuevo (32 bytes aleatorios, guardado con SHA-256, `expires_at` = ahora + 15 min);
  - manda un email con el enlace `${WEB_ORIGIN}/restablecer/<token>`.
- **Después de responder** (en segundo plano) se crea el token y se manda el email. Así el tiempo de respuesta es el mismo exista o no la cuenta: antes de responder solo corren el límite de intentos y la búsqueda del usuario, iguales en los dos casos.
- Si Resend falla, se loguea el error, nunca el token. El cierre ordenado del servidor espera a que terminen los envíos pendientes.

**Restablecer (`POST /auth/reset-password`, cuerpo `{ token, password }`)**

- Si el token no existe, venció o ya se usó: `400 INVALID_RESET_TOKEN`, con el mismo mensaje en los tres casos.
- La contraseña tiene que cumplir la política (`400 WEAK_PASSWORD`).
- En una sola transacción:
  - guarda el hash nuevo;
  - marca el token como usado;
  - invalida los demás tokens del usuario;
  - **revoca todas sus sesiones**.
- No inicia sesión: el usuario va al login con la contraseña nueva.

**Email**

- Interfaz `Mailer` inyectada en `buildApp`. En producción la implementa Resend, con el remitente `EMAIL_FROM` = `Panel Duwoh <no-reply@duwohdevelopers.com>`. El dominio se verifica en Resend antes del deploy (PR 8).
- En **tests**, un mailer falso que guarda los mensajes para poder leer el enlace.
- En **desarrollo**, mientras no esté el front:
  - los emails se escriben en `apps/api/.mail/` (en `.gitignore`);
  - el log solo dice el nombre del archivo, nunca el token.
  - Con el front implementado se pasa a usar Resend también en desarrollo.
- Texto del email en español, en HTML simple y texto plano.

### 4. Límite de intentos

- **Login:** máximo 5 intentos **fallidos** cada 15 min por IP + email.
- **Pedido de recupero:** máximo 5 pedidos cada 15 min por IP + email.
- **Cambio de contraseña:** máximo 5 intentos con la contraseña actual equivocada cada 15 min por usuario.
- Superado el límite: `429 RATE_LIMITED` con cabecera `Retry-After`, **antes** de verificar ninguna contraseña.
- **Sin carreras con requests en paralelo:** cada intento se **reserva antes de verificar** (inserta su fila y recién después cuenta las de la ventana, incluida la propia). Si el conteo pasa de 5, borra su reserva y responde `429`. Si el intento sale bien (login o contraseña actual correctos), borra su reserva, porque no cuenta. Contar primero y registrar al final dejaría que cien intentos simultáneos vieran todos menos de 5 fallos.
- Se guarda en Postgres (tabla `auth_rate_limits`) y no en memoria: sobrevive a un redeploy y se puede testear.
- La clave se guarda como SHA-256 (`ip|email`, o el id del usuario para el cambio de contraseña), para no guardar IPs ni emails en claro.
- Con cada intento permitido se borran las filas de más de 24 h, usando el índice por `created_at`.

**IP real detrás del proxy.** Hoy `trustProxy: true` toma la primera IP de `X-Forwarded-For`, y esa la puede inventar el cliente. Así se podría saltar el límite cambiando la cabecera en cada intento. Este PR lo cambia:

- variable nueva `TRUST_PROXY_HOPS` (número, por defecto `0`);
- en Railway se configura en `1` (PR 8).

### 5. Protección CSRF

- Toda request con método distinto de `GET`, `HEAD` u `OPTIONS` tiene que traer `Origin` igual a `WEB_ORIGIN`.
- Si falta o es distinto: `403 FORBIDDEN_ORIGIN`.
- Junto con `SameSite=Lax`, cubre los formularios y `fetch` desde otros sitios.

### 6. Tablas nuevas (migración generada con `db:generate`)

**`sessions`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `user_id` | `uuid` → `users.id` | `on delete cascade`, índice |
| `refresh_token_hash` | `text` | Único |
| `previous_refresh_token_hash` | `text` nullable | Para detectar reuso |
| `rotated_at` | `timestamptz` nullable | |
| `expires_at` | `timestamptz` | Login + 8 h; nunca cambia |
| `last_used_at` | `timestamptz` | |
| `revoked_at` | `timestamptz` nullable | |
| `user_agent` | `text` nullable | |
| `ip` | `text` nullable | |
| `created_at` | `timestamptz` | |

**`password_reset_tokens`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `user_id` | `uuid` → `users.id` | `on delete cascade` |
| `token_hash` | `text` | Único |
| `expires_at` | `timestamptz` | Creación + 15 min |
| `used_at` | `timestamptz` nullable | |
| `created_at` | `timestamptz` | |

**`auth_rate_limits`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `bigint` identity PK | |
| `action` | enum `auth_action` (`login`, `forgot_password`, `change_password`) | |
| `key_hash` | `text` | Índice `(action, key_hash, created_at)` |
| `created_at` | `timestamptz` | Índice propio, para la limpieza |

Las sesiones y los tokens vencidos no se borran en este PR. La limpieza periódica queda para después: no afecta la seguridad, porque se filtran por fecha.

### 7. Contrato compartido (`packages/shared`)

- **Requests:**
  - `loginRequestSchema`
  - `forgotPasswordRequestSchema`
  - `resetPasswordRequestSchema`
  - `changePasswordRequestSchema`
- **Responses:** `publicUserSchema`, `authUserResponseSchema` (`{ user }`).
- **Códigos de error** como constantes: `INVALID_CREDENTIALS`, `UNAUTHENTICATED`, `SESSION_REVOKED`, `SESSION_STALE`, `RATE_LIMITED`, `INVALID_RESET_TOKEN`, `WEAK_PASSWORD`, `GOOGLE_ACCOUNT`, `FORBIDDEN_ORIGIN`.

### 8. Configuración

| Variable | Regla |
| --- | --- |
| `JWT_ACCESS_SECRET` | Obligatoria, mínimo 32 caracteres |
| `RESEND_API_KEY` | Obligatoria en `production`; opcional en `development` y `test` |
| `EMAIL_FROM` | Obligatoria si hay `RESEND_API_KEY` |
| `TRUST_PROXY_HOPS` | Número ≥ 0, por defecto `0` |

- Se suman a `.env.example`.
- La app recibe un `clock` inyectable (por defecto `() => new Date()`), para poder testear las 8 h y los 15 min sin esperar.

### 9. Dependencias

- `@fastify/cookie`
- `jose`: firma y verificación del JWT.
- `resend`: SDK oficial.

### 10. Tests (contra la base de tests)

**Login**
- Credenciales correctas: `200`, las dos cookies con `HttpOnly` y `SameSite=Lax`, y una fila en `sessions`.
- Contraseña incorrecta, email inexistente, usuario inactivo y usuario sin contraseña dan el mismo `401 INVALID_CREDENTIALS`.
- El email se normaliza: `MARTIN@…` entra.

**Sesión**
- `GET /me` con cookie válida: `200`. Sin cookie o con JWT alterado: `401`.
- **Vence a las 8 h aunque haya actividad:** refrescando cada 10 min, a las 8 h el refresh y `/me` dan `401`.
- Usuario desactivado con sesión abierta: `/me` y `/auth/refresh` dan `401`.

**Refresh**
- Rota el token: el nuevo sirve y el anterior ya no.
- **Reuso** de un token rotado (pasada la gracia de 30 s) revoca todas las sesiones del usuario.
- Dentro de la gracia: `401 SESSION_STALE` sin revocar.
- Un token de dos rotaciones atrás, o un secreto inventado con un id de sesión real: `401` sin revocar ni borrar cookies.

**Logout**
- Revoca la sesión: el access token anterior deja de servir enseguida.
- Sin sesión responde `204`.

**Recupero**
- Email existente: se manda el email con un enlace válido.
- Email inexistente o cuenta de Google: la misma respuesta y ningún email.
- El token vence a los 15 min.
- Es de un solo uso.
- Pedir uno nuevo invalida el anterior.
- Restablecer revoca todas las sesiones abiertas.
- Rechaza contraseñas débiles.
- Responde sin esperar a crear el token ni a mandar el email.

**Cambio de contraseña**
- Exige la contraseña actual.
- Cuenta de Google: `400 GOOGLE_ACCOUNT`.
- Revoca las demás sesiones y no la actual.
- Rechaza contraseñas débiles.
- Al sexto intento con la contraseña actual equivocada en 15 min: `429`.

**Límite de intentos**
- Login: 5 fallidos y el sexto da `429` aunque la contraseña sea correcta. Otro email desde la misma IP no está bloqueado.
- Pasados 15 min vuelve a permitir.
- Pedido de recupero: lo mismo con 5 pedidos.
- Con 20 intentos de login o pedidos de recupero **en paralelo**, como mucho 5 pasan.
- Con `TRUST_PROXY_HOPS=0`, cambiar `X-Forwarded-For` no saltea el límite.

**CSRF**
- `POST` sin `Origin` o con otro origen: `403`.
- Con `WEB_ORIGIN`: pasa.

**Logs**
- Ni la contraseña, ni el refresh token, ni el token de recupero aparecen en los logs de una request de login, refresh y recupero (capturando la salida del logger).

## Fuera de alcance

- Login con Google (PR 4).
- Endpoints de usuarios (`/users`): alta, roles y desactivación (PR 5). Este PR deja `revokeAllSessions` listo para la desactivación.
- Pantallas de login y recupero (PR 6).
- Limpieza periódica de sesiones y tokens vencidos.
- Listar o cerrar sesiones abiertas desde la UI.
- 2FA.

## Criterios de aceptación

- [ ] Con un admin del seed, `POST /auth/login` deja las cookies y `GET /me` devuelve el usuario.
- [ ] El refresh rota el token; reusar uno viejo revoca todas las sesiones.
- [ ] La sesión vence a las 8 horas del login aunque haya actividad.
- [ ] Logout corta el acceso enseguida.
- [ ] El recupero manda el email (archivo en `apps/api/.mail/` en local), el enlace vence a los 15 min y sirve una sola vez.
- [ ] Al restablecer la contraseña se cierran todas las sesiones.
- [ ] Sexto intento fallido de login en 15 min: `429`.
- [ ] Un usuario desactivado no puede usar una sesión abierta.
- [ ] Ningún token ni contraseña en la base en claro ni en los logs.
- [ ] Variables nuevas en `.env.example` y validadas al arrancar.
- [ ] Lint, typecheck y tests en verde.

## Decisiones

1. **Emails en local:** por ahora se guardan como archivos en `apps/api/.mail/`; con el front implementado se usa Resend.
2. **Remitente:** `Panel Duwoh <no-reply@duwohdevelopers.com>`.
3. **Cuentas de Google:** no tienen contraseña. No pueden cambiarla ni recuperarla; entran solo con Google.
