---
id: 004-api-google
autor: martin
estado: on-hold         # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/003-api-auth/spec.md
pr: "feat(api): google"   # PR 4 de la spec 000
---

# API Google — login con Google para usuarios registrados

> **En pausa (2026-12-09).** Decisión de Martin: por ahora el panel tiene solo login con email y contraseña. Esta spec queda como feature futura, sin implementar; las preguntas abiertas del final siguen pendientes para cuando se retome. Mientras tanto, el front (PR 6) no muestra el botón "Ingresar con Google".

## Objetivo

Que un usuario **ya registrado y activo** pueda iniciar sesión con su cuenta de Google. El resultado es la misma sesión que con email y contraseña: cookies, 8 h máximo, refresh rotativo y logout del PR 3.

No hay registro abierto. Si el email de Google no corresponde a un usuario del panel, el login se rechaza.

Implementa la spec 000, punto 3 ("Google (OAuth 2.0 / OpenID Connect)") y su criterio de aceptación "Google rechaza emails no registrados".

## Cómo funciona

Es el flujo estándar de OpenID Connect con código de autorización y PKCE. El navegador va y vuelve de Google; la API habla con Google directamente para canjear el código.

```
Front                 API                                   Google
  │ click "Ingresar    │                                        │
  │ con Google" ──────►│ GET /auth/google                       │
  │                    │  genera state, nonce y PKCE,           │
  │                    │  los guarda en una cookie firmada      │
  │◄─ 302 ─────────────│                                        │
  │ ──────────────────────────── elige cuenta ────────────────►│
  │◄──────────────── 302 a /auth/google/callback?code&state ───│
  │ ──────────────────►│ GET /auth/google/callback              │
  │                    │  verifica state ── canjea el código ──►│
  │                    │◄── id_token ───────────────────────────│
  │                    │  verifica id_token, busca el usuario,  │
  │                    │  crea la sesión (igual que el login)   │
  │◄─ 302 a WEB_ORIGIN/ con las cookies de sesión               │
```

## Alcance

### 1. `GET /auth/google`

- Genera:
  - `state`: 32 bytes aleatorios, contra CSRF del login;
  - `nonce`: 32 bytes aleatorios, ata el `id_token` a este intento;
  - `code_verifier` de PKCE, con su `code_challenge` (S256).
- Los guarda en la cookie `duwoh_oauth`:
  - JWT HS256 firmado con `JWT_ACCESS_SECRET`, así no se puede alterar;
  - `HttpOnly`, `SameSite=Lax`, `Path=/auth/google`, vence a los 10 min.
- Responde `302` a `https://accounts.google.com/o/oauth2/v2/auth` con:
  - `client_id`, `redirect_uri` (`GOOGLE_REDIRECT_URI`), `response_type=code`;
  - `scope=openid email profile`;
  - `state`, `nonce`, `code_challenge` y `code_challenge_method=S256`;
  - `prompt=select_account`, para que se pueda elegir entre varias cuentas de Google.

### 2. `GET /auth/google/callback`

**Pasos, en orden.** Cualquier falla redirige al front con un código de error (punto 3).

1. Si Google devolvió `error` (por ejemplo, el usuario canceló): `cancelled`.
2. El `state` de la URL tiene que coincidir con el de la cookie `duwoh_oauth`, válida y sin vencer. Si no: `invalid_state`. La cookie se borra siempre.
3. Canjea el `code` en `https://oauth2.googleapis.com/token` con `client_secret` y `code_verifier`. Si falla: `failed`.
4. Verifica el `id_token`:
   - firma con las claves públicas de Google (JWKS, cacheadas);
   - `iss` = `https://accounts.google.com` o `accounts.google.com`;
   - `aud` = `GOOGLE_CLIENT_ID`;
   - que no esté vencido;
   - `nonce` igual al de la cookie;
   - `email_verified` = `true`.

   Si algo no cumple: `failed`.
5. Busca al usuario:
   - primero por `google_sub` (el id estable de la cuenta de Google);
   - si no hay, por email normalizado.
6. Decide:

| Caso | Resultado |
| --- | --- |
| Ningún usuario con ese `sub` ni ese email | `not_registered` |
| Usuario inactivo | `inactive` |
| Encontrado por email, pero ya tiene **otro** `google_sub` | `account_mismatch` |
| Encontrado por email, sin `google_sub` | Se vincula: se guarda el `sub` y entra |
| Encontrado por `sub` | Entra, aunque el email de Google haya cambiado |

7. Crea la sesión con lo mismo que el login del PR 3 (`createSession` y las mismas cookies).
8. Responde `302` a `${WEB_ORIGIN}/`.

### 3. Errores

El callback es una navegación del navegador, no un `fetch`: los errores no salen como JSON. Redirigen a `${WEB_ORIGIN}/login?error=google_<código>`, para que el front (PR 6) muestre el mensaje.

| Código | Mensaje sugerido para el front |
| --- | --- |
| `cancelled` | Cancelaste el ingreso con Google. |
| `not_registered` | Tu cuenta de Google no está habilitada en el panel. Pedile acceso a un administrador. |
| `inactive` | Tu usuario está desactivado. |
| `account_mismatch` | Tu usuario ya está vinculado a otra cuenta de Google. |
| `invalid_state` | El ingreso venció o no es válido. Probá de nuevo. |
| `failed` | No se pudo ingresar con Google. Probá de nuevo. |
| `unavailable` | El ingreso con Google no está configurado (solo en local). |

- Los mensajes van en `packages/shared` como `GOOGLE_LOGIN_ERRORS`, para que el front los reuse.
- `not_registered` no revela nada que el usuario no sepa: ya probó que controla ese email.
- El log registra el motivo, pero nunca el `code`, los tokens de Google ni el `id_token`.

### 4. Cliente de Google

- Interfaz `GoogleAuth` inyectada en `buildApp`, igual que el `Mailer`:
  - `authorizationUrl({ state, nonce, codeChallenge })`;
  - `exchangeCode(code, codeVerifier, nonce)`: devuelve `{ sub, email, name }` ya verificados.
- La implementación real usa `fetch` y `jose`, que ya está instalado: `createRemoteJWKSet` para las claves de Google y `jwtVerify` para el `id_token`. No suma dependencias.
- Los endpoints de Google son constantes del código, sin discovery en cada arranque.
- En tests, un `GoogleAuth` falso. La verificación del `id_token` se testea aparte con un par de claves RSA generado en el test y un JWKS local.

### 5. Configuración

| Variable | Regla |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Obligatoria en `production`; opcional en `development` y `test` |
| `GOOGLE_CLIENT_SECRET` | Obligatoria si hay `GOOGLE_CLIENT_ID` |
| `GOOGLE_REDIRECT_URI` | URL. Obligatoria si hay `GOOGLE_CLIENT_ID` |

- Sin `GOOGLE_CLIENT_ID` en local, `/auth/google` redirige con `google_unavailable`. Así se puede trabajar sin credenciales de Google.
- Ya están en `.env.example`.

### 6. Configuración en Google Cloud (la hacés vos, una vez)

1. En [Google Cloud Console](https://console.cloud.google.com/), creá un proyecto (por ejemplo "Panel Duwoh").
2. En **Google Auth Platform → Branding**, configurá la pantalla de consentimiento:
   - nombre "Panel Duwoh";
   - email de soporte;
   - dominio autorizado `duwohdevelopers.com`.
3. En **Audience**, elegí el tipo de usuarios (ver pregunta abierta 2).
4. En **Data access**, los scopes `openid`, `email` y `profile`. No son sensibles, así que no requieren verificación de Google.
5. En **Clients → Create client**, tipo "Web application", con **Authorized redirect URIs**:
   - `http://localhost:3000/auth/google/callback`
   - `https://api.duwohdevelopers.com/auth/google/callback`
6. Copiá el Client ID y el Client secret a tu `.env`. Nunca al código.

### 7. Tests

**Inicio (`GET /auth/google`)**
- Redirige a Google con `client_id`, `redirect_uri`, `state`, `nonce`, `code_challenge` y `S256`.
- Deja la cookie `duwoh_oauth` `HttpOnly` con `Path=/auth/google`.
- Sin configuración de Google: redirige con `google_unavailable`.

**Callback**
- Usuario registrado sin `google_sub`: lo vincula, crea la sesión, deja las cookies y redirige a `WEB_ORIGIN/`. Después, `GET /me` responde `200`.
- Usuario ya vinculado cuyo email de Google cambió: entra por `sub`.
- Email no registrado: `not_registered`, sin sesión.
- Usuario inactivo: `inactive`.
- Email de un usuario vinculado a otro `sub`: `account_mismatch`, sin cambiar el vínculo.
- `state` distinto al de la cookie, sin cookie, o cookie vencida (más de 10 min): `invalid_state`.
- Google devuelve `error=access_denied`: `cancelled`.
- Falla el canje del código: `failed`.

**Verificación del `id_token`** (con claves de test)
- Acepta uno válido.
- Rechaza: firma de otra clave, `aud` distinto, `iss` distinto, vencido, `nonce` distinto y `email_verified=false`.

**Logs**
- No aparecen el `code`, el `id_token` ni el `state`.

## Fuera de alcance

- Botón "Ingresar con Google" y pantalla de errores (PR 6).
- Desvincular una cuenta de Google o vincularla desde la UI.
- Crear usuarios desde Google (no hay registro abierto).
- Usar tokens de Google para otras APIs (Drive, Calendar): solo se usa para identificar al usuario.

## Criterios de aceptación

- [ ] Con las credenciales en `.env`, `http://localhost:3000/auth/google` lleva a Google y, con un email registrado, vuelve a `http://localhost:5173/` con sesión iniciada.
- [ ] Un email de Google no registrado vuelve al login con `error=google_not_registered` y sin sesión.
- [ ] Un usuario inactivo no entra con Google.
- [ ] La sesión de Google se comporta igual que la de contraseña: 8 h, refresh rotativo y logout.
- [ ] Ningún token de Google ni `client_secret` en logs ni en el código.
- [ ] Lint, typecheck y tests en verde.

## Preguntas abiertas

1. **Usuarios con contraseña que entran con Google.** Si un usuario se creó con contraseña y después entra con Google usando el mismo email, la spec propone **vincularlo**: guarda su `google_sub` y conserva la contraseña, así puede entrar de las dos formas. La alternativa es rechazarlo, para que cada cuenta sea solo de contraseña o solo de Google. ¿Cuál preferís?
2. **¿Quiénes pueden usar Google?** Si todos usan cuentas de Google Workspace de `duwohdevelopers.com`, se puede marcar la app como **Internal** en Google y además exigir ese dominio en la API (claim `hd`). Si alguien usa Gmail personal, la app tiene que ser **External**. ¿Usan Workspace con el dominio de Duwoh, Gmail personal, o una mezcla?
