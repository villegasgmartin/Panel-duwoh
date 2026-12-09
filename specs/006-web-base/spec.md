---
id: 006-web-base
autor: martin
estado: draft           # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-11-26 (revisada 2026-12-10)
depende-de: specs/003-api-auth, specs/005-api-recursos, specs/007-api-rol-cliente
pr: "feat(web): base"   # PR 6 de la spec 000
---

# Web base — tema, componentes y layout de CodeDesk en TypeScript

## Objetivo

Reemplazar la página de texto actual de `apps/web` por la base real del panel, **reutilizando lo visual de CodeDesk** (`legacy/codedesk/`):

- tema claro/oscuro;
- componentes compartidos (`shared/ui`);
- layout del Dashboard: menú lateral, encabezado con saludo y reloj, perfil;
- pantallas de Login, recupero y restablecimiento de contraseña, y aceptación de invitación.

Todo convertido a TypeScript y sin Firebase. Queda lista la estructura (rutas, capa de datos, sesión, guards por rol) para que el PR de secciones solo agregue contenido.

## Contexto

Es el **PR 6** de la [spec 000](../000-fundaciones/spec.md). Va después de los PRs de la API (2, 3, 5 y 5b), así que el login, el recupero y la invitación se conectan contra la API real desde el principio, sin datos falsos.

> Revisada el 2026-12-10 contra lo implementado en la API: nombres reales de los schemas de `shared`, códigos de error del PR 3, invitaciones del PR 5 y rol `client` del PR 5b.

## Alcance

### 1. Dependencias de `apps/web`

`@mui/material`, `@mui/icons-material`, `@emotion/react`, `@emotion/styled`, `@fontsource/inter`, `react-router-dom`, `dayjs`, `@mui/x-date-pickers`, `@zxcvbn-ts/core` + `@zxcvbn-ts/language-common` + `@zxcvbn-ts/language-es-es` (fortaleza de contraseña).

Para tests: `@testing-library/react`, `@testing-library/user-event`, `jsdom`.

**No** entran: `firebase`, `vite-plugin-pwa`, `@noble/*`, `@dnd-kit/*` (llega con Tareas), `@mui/x-charts`, `react-colorful`.

### 2. Qué se porta de CodeDesk

| Origen (`legacy/codedesk/src/`) | Destino (`apps/web/src/`) | Cambios |
| --- | --- | --- |
| `theme/theme.js` | `theme/theme.ts` | Tipado. *Module augmentation* de MUI para `palette.app` (los colores propios). |
| `context/ThemeModeContext.jsx` | `theme/ThemeModeProvider.tsx` | Tipado. La preferencia sigue en `localStorage`, dentro de `try/catch`. |
| `shared/ui/*` (Stack, PageHeader, StatsGrid, EmptyState, SectionLabel, Dialogs, styles, Filters, Toast, PageShell, Chips, InfoBox, Section, OptionToggle, DateField) | `shared/ui/*.tsx` | Tipado de props. `Dialogs` (397 líneas) se divide. De `Filters` se portan `FilterBar`, `FilterSelect` y `SearchField`; los helpers de proyectos no. |
| `shared/ui/ProjectAvatar`, `ProjectSelect` | — | Quedan para el PR de secciones, cuando exista el tipo `Project`. |
| `shared/utils/index.js` | `shared/utils/*.ts` | Solo lo genérico: `normalizeUrl`, `getShortUrl`, `copyToClipboard`, `formatDate`, `formatMoney`. Lo de pagos queda para la fase de finanzas. |
| `pages/Dashboard/Dashboard.jsx` (875 líneas) | `layout/` | Se divide en `AppLayout`, `Sidebar`, `AppHeader`, `Greeting`, `HeaderClock`, `ProfileMenu`. El menú sale de una tabla de secciones con el rol requerido. La sección activa sale de la URL, no de `localStorage`. |
| `pages/Login/Login.jsx` (741 líneas) + `Login.css` | `pages/auth/` | Se divide en `AuthLayout` (panel de marca), `LoginForm`, `PasswordField` y `ForgotPasswordPage` / `ResetPasswordPage`, que reusan el mismo layout. Los textos del panel de marca se adaptan a Duwoh (los de CodeDesk hablan de cobros, notas, etc.). Se mantiene "recordar email" y el aviso de Bloq Mayús. |
| `App.jsx` (`Guard`) | `routes/` | Reescrito: `RequireAuth`, `RequireRole`, `PublicOnly`. |
| `context/AuthContext.jsx`, `firebase/`, `shared/hooks/useUserCollection.js`, `shared/utils/vault.js` | — | No se portan. |
| Foto de perfil (Firebase Storage) | — | Sale. El perfil muestra avatar con iniciales. |

Ningún archivo nuevo supera ~300 líneas.

### 3. Rutas

| Ruta | Acceso | Contenido en este PR |
| --- | --- | --- |
| `/login` | Solo sin sesión | Login con email/contraseña. **Sin botón "Ingresar con Google"**: la spec 004 está en pausa |
| `/recuperar` | Solo sin sesión | Pedido de recupero. Siempre muestra el mismo mensaje de "si el email existe, te llegó un correo" |
| `/restablecer/:token` | Solo sin sesión | Nueva contraseña + confirmación, con medidor de fortaleza |
| `/invitacion/:token` | Solo sin sesión | Aceptar la invitación ([spec 005](../005-api-recursos/spec.md)): el usuario invitado elige su contraseña, con el mismo formulario y medidor que `/restablecer`. Después va al login |
| `/` | Sesión | Inicio: saludo y `EmptyState` |
| `/clientes`, `/clientes/:id` | Sesión | `PageShell` + `PageHeader` + `EmptyState` ("Se construye en el próximo PR") |
| `/proyectos`, `/proyectos/:id` | Sesión | Ídem |
| `/tareas` | Sesión | Ídem |
| `/usuarios` | Solo `admin` | Ídem. Un `member` es redirigido a `/` |
| `/avance` | Sesión, cualquier rol | Vista de avance del rol `client` ([spec 007](../007-api-rol-cliente/spec.md)). En este PR, `EmptyState`; el contenido va en el PR 7 |
| `*` | — | Redirige a `/` |

- Las secciones se cargan con `lazy()` (como en CodeDesk).
- Recargar en cualquier ruta mantiene la sección (el `vercel.json` ya redirige todo a `index.html`).
- Si la sesión venció, se vuelve a `/login` y, tras ingresar, se regresa a la ruta donde estaba.
- **Rol `client`:** después del login va a `/avance`. Todas las rutas del equipo (`/`, `/clientes`, `/proyectos`, `/tareas`, `/usuarios`) lo redirigen a `/avance`, y no ve el menú del panel: solo su vista, el cambio de tema y el perfil.

### 4. Capa de datos (`src/api/`)

- `client.ts` — cliente HTTP único:
  - `credentials: 'include'`, base `VITE_API_URL` (validada con Zod al iniciar la app).
  - Errores parseados con `apiErrorSchema` de `@duwoh/shared` → `ApiRequestError` con `code`, `message` y `status`.
  - Ante un **401**: un único `POST /auth/refresh` compartido entre las peticiones simultáneas y reintento de la original. Si el refresh falla, emite "sesión vencida" → redirección a `/login`.
  - Si el refresh responde `401 SESSION_STALE` (otra pestaña renovó la sesión un instante antes, PR 3), no es un vencimiento: reintenta la petición original una vez con las cookies nuevas.
  - `429 RATE_LIMITED`: muestra el mensaje de la API y cuántos minutos esperar (cabecera `retry-after`).
- `auth.ts` — `login`, `logout`, `getMe`, `forgotPassword`, `resetPassword`, `acceptInvitation`, `changePassword`.
- Los componentes nunca llaman a `fetch`: usan estos módulos.

**Contrato en `packages/shared`** (ya creado en los PRs de la API; el front lo reusa, no lo duplica):

- Requests: `loginRequestSchema`, `forgotPasswordRequestSchema`, `resetPasswordRequestSchema`, `changePasswordRequestSchema` (PR 3) y `acceptInvitationRequestSchema` (PR 5).
- Respuesta de `/me` y del login: `authUserResponseSchema` → `{ user: { id, email, name, role } }`.
- Roles: `ROLES`, `ROLE_LABELS` e `isStaffRole` (PR 5b).
- Errores: `apiErrorSchema`, `AUTH_ERRORS` y `RESOURCE_ERRORS`.
- Contraseña: `passwordSchema` y `checkPasswordStrength()` desde `@duwoh/shared/password-strength`: mínimo 12 caracteres y zxcvbn ≥ 3. En el front, los diccionarios de zxcvbn se cargan de forma diferida, solo en las pantallas de restablecer, invitación y cambio de contraseña.

### 5. Sesión

- `SessionProvider` + `useSession()`: `status` (`loading` · `authenticated` · `anonymous`), `user`, `login()`, `logout()`. Al iniciar consulta `GET /me`.
- **Perfil:** el menú de perfil permite cambiar la contraseña (`PATCH /me/password`), con el mismo medidor de fortaleza. Al cambiarla, la API cierra las otras sesiones; la actual sigue.
- Para probar en local se usan los admins del seed (`npm run db:seed`) y usuarios `member` creados con la API.

### 6. Menú según rol

| Sección | `admin` | `member` | `client` |
| --- | --- | --- | --- |
| Inicio, Clientes, Proyectos, Tareas | Sí | Sí | No (sin menú) |
| Usuarios | Sí | No | No |
| Avance | No en el menú (se llega desde cada proyecto en el PR 7) | Ídem | Es su única pantalla |

El menú oculta; la ruta `/usuarios` además redirige. La protección real sigue estando en la API.

### 7. Marca

- Nombre en pantalla y `<title>`: **Panel Duwoh**.
- Los logos de `legacy/` son de **CodeDesk** y no se usan.
- Logos de Duwoh: los pasó Martin (zip "Versiones LOGOTIPO", PNG con fondo transparente y PDF). Hay dos versiones:
  - **Full:** ";DUWOH" + "developers".
  - **Solo:** ";DUWOH".

  Cada una viene en tres variantes:
  - *oficial*: ";D" blanco + "UWOH" verde menta, para fondo oscuro;
  - *negativa*: todo blanco;
  - *positiva una tinta*: todo violeta oscuro, para fondo claro.

| Uso | Archivo de origen | Destino |
| --- | --- | --- |
| Login (fondo oscuro) | `FULL OFICIAL.png` | `assets/brand/logo-full-dark.png` |
| Menú lateral, tema oscuro | `SOLO OFICIAL.png` | `assets/brand/logo-dark.png` |
| Menú lateral, tema claro | `SOLO POSITIVA UNA TINTA.png` | `assets/brand/logo-light.png` |
| Favicon / ícono | recorte del ";" o ";D" | `public/logo.ico`, `apple-touch-icon.png` |

- Los originales pesan ~170 KB y miden más de 6000 px de ancho. Se exportan a 2× del tamaño en pantalla (unos 600 px de ancho) y se optimizan.
- El favicon actual (`apps/web/public/logo.ico`) es el de CodeDesk y se reemplaza.

### 8. Calidad y tests (Vitest + Testing Library, `jsdom`)

- **Cliente HTTP:** un 401 dispara un solo refresh aunque haya varias peticiones a la vez; si el refresh funciona, reintenta; si falla, emite sesión vencida; los errores se parsean con la forma `{ error: { code, message } }`.
- **Guards:** sin sesión → `/login`; con sesión en `/login` → `/`; `member` en `/usuarios` → `/`; `client` en cualquier ruta del equipo → `/avance`.
- **Cambio de contraseña:** exige la actual, valida la nueva con el medidor y muestra el error de la API si la actual no coincide.
- **Menú:** `admin` ve Usuarios y `member` no.
- **Login:** validación de email y contraseña vacíos; muestra el error que devuelve la API.
- **Restablecer:** rechaza contraseñas de menos de 12 caracteres o débiles; las dos contraseñas tienen que coincidir.
- **Tema:** el cambio claro/oscuro persiste al recargar.
- `npm run lint`, `npm run typecheck` y `npm test` en verde.

## Fuera de alcance

- Contenido de Clientes, Proyectos, Tareas y Usuarios (PR 7, `feat(web): secciones`).
- Vista de avance para el rol `client` ([spec 007](../007-api-rol-cliente/spec.md)): va en el PR 7. Desde este PR, un usuario `client` que inicia sesión no ve el menú ni las secciones del panel; las rutas del equipo lo redirigen a su vista de avance.
- Endpoints de la API: auth y recursos (PRs 2, 3 y 5).
- Botón "Ingresar con Google" y manejo de `?error=google_…`: la [spec 004](../004-api-google/spec.md) está en pausa. Se agregan cuando se retome.
- PWA / funcionamiento offline.
- Foto de perfil.
- Borrar `legacy/`: se borra en el PR 7.

## Criterios de aceptación

- [ ] `npm run dev` muestra el Login con el estilo de CodeDesk y la marca Duwoh.
- [ ] Se ingresa con email/contraseña contra la API real, como admin o como member, y se navega el layout completo: menú, encabezado con saludo y reloj, perfil y cierre de sesión.
- [ ] El recupero de contraseña funciona de punta a punta (pedido → email → restablecer).
- [ ] Un usuario invitado elige su contraseña desde el enlace del email y después entra.
- [ ] Un usuario `client` entra y ve solo `/avance`, sin el menú del panel.
- [ ] Modo claro y oscuro funcionan y la preferencia se recuerda.
- [ ] Cada sección tiene su URL; recargar no saca de la sección; un `member` no ve ni puede abrir `/usuarios`.
- [ ] Las pantallas de recupero y restablecimiento validan con las mismas reglas que va a usar la API (schemas de `@duwoh/shared`).
- [ ] Ningún componente llama a `fetch` fuera de `src/api/`.
- [ ] Ningún archivo de `apps/web/src` supera ~300 líneas.
- [ ] Sin dependencias de Firebase en `apps/web`.
- [ ] Lint, typecheck y tests en verde.

## Preguntas abiertas


1. ~~Colores del tema~~ **Decidido (Martin, 2026-11-26):** se usan los colores de Duwoh, con tema claro y oscuro. Colores tomados de los logos:
   - violeta `#2E1941`;
   - menta `#33FFBB`.

   Criterio para armar la paleta:
   - **Claro:** el violeta es el color principal (botones, links, ítem activo del menú). El menta va en acentos y fondos suaves, nunca como texto sobre blanco, porque no tiene contraste suficiente.
   - **Oscuro:** el fondo y las superficies son violetas oscuros derivados de `#2E1941`, y el menta es el color principal. El texto de los botones en menta es violeta oscuro.
   - **Login:** siempre oscuro, sobre violeta, con el logo oficial.
   - Se mantiene la estructura de `palette.app` de CodeDesk; solo cambian los valores.
   - Todo par texto/fondo cumple contraste WCAG AA (4.5:1).
2. ~~Textos del panel de marca del Login~~ **Decidido (2026-12-10):** "Clientes y dominios", "Proyectos por equipo", "Tareas con checklist".
3. ~~Guardar los logos en el repo~~ **Decidido (2026-12-10):** Martin descomprime el zip en `apps/web/src/assets/brand/originals/`. En este PR se exportan al tamaño y los nombres de la tabla de Marca; los originales no se commitean (quedan en `.gitignore`).
