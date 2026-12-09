---
id: 005-api-recursos
autor: martin
estado: done            # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/003-api-auth/spec.md
pr: "feat(api): usuarios, clientes, proyectos y tareas"   # PR 5 de la spec 000
---

# API recursos — usuarios, clientes, proyectos y tareas, con permisos

## Objetivo

Dejar en la API todo lo que el front (PRs 6 y 7) necesita para gestionar los recursos de la fase 0, con los permisos por rol y por proyecto **validados en la API**:

- usuarios: alta, rol, activar y desactivar, proyectos asignados;
- clientes, con varios dominios y varias fichas de Google Business;
- proyectos, con sus miembros;
- tareas: tablero, checklist y orden.

Implementa la spec 000, puntos "Permisos", 4 (modelo de datos), 5 (contrato) y 7 (tests de permisos). El comportamiento de tareas y proyectos sigue a CodeDesk (`legacy/codedesk`): estados, prioridades, checklist y orden.

## Permisos

Reglas que aplican a todos los endpoints de este PR:

- Todas las rutas requieren sesión (`authenticate` del PR 3). Sin sesión: `401`.
- Lo que es solo para admin responde `403 FORBIDDEN` a un member.
- Un recurso fuera del alcance de un member (un proyecto al que no está asignado, una tarea de ese proyecto que no le asignaron, un cliente que no está en sus proyectos) responde **`404 NOT_FOUND`**, igual que si no existiera. Así no se revela qué existe.
- El rol y el estado activo se leen de la base en cada request (ya lo hace el PR 3). Un cambio de rol o una desactivación aplican en el request siguiente.

| Recurso | `admin` | `member` |
| --- | --- | --- |
| Usuarios | Todo | Nada (`403`) |
| Clientes: ver | Todos, ficha completa | Solo clientes de sus proyectos, con campos limitados |
| Clientes: crear y editar | Sí | No (`403`) |
| Proyectos: ver | Todos, incluidos los archivados | Solo asignados y no archivados |
| Proyectos: crear, archivar, cambiar cliente, asignar personas | Sí | No (`403`) |
| Proyectos: editar datos | Sí | Solo asignados: nombre, descripción, tipo, estado y color |
| Tareas: ver | Todas | Las de sus proyectos (asignados y no archivados) **y las que tiene asignadas**, de cualquier proyecto no archivado |
| Tareas: crear | En cualquier proyecto | En sus proyectos |
| Tareas: editar, reasignar y reordenar | Todas | Las de sus proyectos y las que tiene asignadas |
| Tareas: borrar | Todas | Las de sus proyectos |
| Tareas: a quién se asignan | A cualquier usuario activo | A cualquier usuario activo, admin o member |
| Equipo (`GET /team`) | Sí | Sí |

Los helpers van en `src/auth/permissions.ts`:

- `requireAdmin`: preHandler que da `403`;
- `projectScope(auth)`: el filtro SQL de los proyectos visibles;
- `assertProjectAccess(auth, projectId)`: da `404` si el proyecto no es visible;
- `taskScope(auth)` y `assertTaskAccess(auth, taskId, action)`: tareas visibles y qué se puede hacer con cada una.

**Por qué un member asigna a cualquiera.** Los empleados de Duwoh se pasan trabajo entre ellos: quien termina su parte la devuelve a un admin o a otro empleado, y la persona de SEO crea tareas para otros. Si el responsable no es miembro del proyecto, ve y edita **solo esa tarea**, no el proyecto ni sus otras tareas. Si la reasigna a otro, deja de verla.

## Alcance

### 1. Usuarios (solo admin)

| Método y ruta | Descripción |
| --- | --- |
| `GET /users` | Lista todos: `{ id, email, name, role, isActive, invitationPending, createdAt, projects: [{ id, name }] }` |
| `POST /users` | Invita: `{ email, name, role }` |
| `POST /users/:id/invitation` | Reenvía la invitación (solo si sigue pendiente) |
| `PATCH /users/:id` | Cambia `name`, `email`, `role` o `isActive` |
| `PUT /users/:id/projects` | Reemplaza los proyectos asignados: `{ projectIds }` |

**Alta por invitación.** El admin no conoce ni elige la contraseña: la elige el usuario.

- `POST /users` crea el usuario **sin contraseña**, con el rol que eligió el admin. El email se normaliza; si ya existe, `409 EMAIL_TAKEN`.
- Le manda un email con el enlace `${WEB_ORIGIN}/invitacion/<token>`:
  - 32 bytes aleatorios, guardado con SHA-256;
  - **válido 48 h** y de un solo uso.
- Se usa la tabla `password_reset_tokens` del PR 3, con una columna nueva `purpose` (`reset` · `invitation`). Un token de recupero no sirve como invitación ni al revés.
- El email se crea y se manda en segundo plano, como el recupero del PR 3.
- **Mientras la invitación está pendiente:**
  - el usuario no puede entrar: `401 INVALID_CREDENTIALS`, como cualquier credencial inválida;
  - `invitationPending` es `true` (no tiene contraseña ni `google_sub`);
  - `POST /users/:id/invitation` invalida la invitación anterior y manda una nueva. Si ya no está pendiente o el usuario está desactivado: `409 INVITATION_NOT_PENDING`.
- **Aceptar** (`POST /auth/accept-invitation`, público, `{ token, password }`):
  - token inexistente, vencido, ya usado, o de un usuario inactivo: `400 INVALID_INVITATION`;
  - la contraseña tiene que cumplir la política del PR 3 (`400 WEAK_PASSWORD`);
  - guarda la contraseña y marca el token como usado, en una transacción;
  - no inicia sesión: el usuario va al login, como en el recupero.
- **El rol** queda fijado desde la invitación. El admin lo puede cambiar cuando quiera (`PATCH /users/:id`), antes o después de que el usuario acepte.
- **Desactivar** (`isActive: false`) revoca todas las sesiones del usuario (`revokeAllSessions`, PR 3).
- **Protección:** un admin no puede desactivarse ni quitarse el rol de admin a sí mismo (`409 SELF_CHANGE`). Así siempre queda al menos el admin que hace el cambio.
- **No se borran usuarios:** se desactivan. Sus tareas y vínculos quedan.
- `PUT /users/:id/projects` y `PUT /projects/:id/members` modifican la misma tabla. Cada uno resuelve un lado de la pantalla: el de usuario y el de proyecto.

**Equipo (`GET /team`, cualquier usuario con sesión).** Devuelve los usuarios activos con invitación aceptada, solo `{ id, name }`, para elegir a quién asignar una tarea. No incluye email, rol ni proyectos.

### 2. Clientes

**Tabla `clients`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `name` | `text` | Obligatorio |
| `contact_name` | `text` nullable | Persona de contacto |
| `phone` | `text` nullable | |
| `email` | `text` nullable | Normalizado |
| `country` | `text` nullable | |
| `tax_id` | `text` nullable | CUIT: si se carga, 11 dígitos sin guiones y dígito verificador válido |
| `maintenance_type` | enum `maintenance_type` | `ninguno` · `trabajo_unico` · `tecnico` · `seo_local` · `seo_web` · `completo`. Por defecto `ninguno` |
| `status` | enum `client_status` | `activo` · `pausado` · `baja`. Por defecto `activo` |
| `responsible_id` | `uuid` → `users.id` nullable | Tiene que ser un admin activo |
| `last_payment_date` | `date` nullable | Se carga a mano en esta fase |
| `notes` | `text` nullable | Observaciones |
| `created_at`, `updated_at` | `timestamptz` | |

**Tablas hijas**

| Tabla | Columnas | Reglas |
| --- | --- | --- |
| `client_domains` | `id`, `client_id` (cascade), `domain`, `is_primary` | Dominio sin protocolo ni barra final, en minúsculas. **Único en todo el panel**: un dominio pertenece a un solo cliente (`409 DOMAIN_TAKEN`). Si hay dominios, exactamente uno es principal; si no se marca ninguno, el primero |
| `client_google_profiles` | `id`, `client_id` (cascade), `name`, `url` | `url` válida `https://` |

**Endpoints**

| Método y ruta | Acceso | Descripción |
| --- | --- | --- |
| `GET /clients` | admin: todos. member: los de sus proyectos | Filtros: `?status=`, `?maintenanceType=`, `?responsibleId=` (solo admin: revelarían esos datos, `403` a un member) y `?q=` (nombre o dominio) |
| `GET /clients/:id` | admin; member si el cliente está en uno de sus proyectos | Con sus dominios y fichas. Para admin, también sus proyectos |
| `POST /clients` | admin | Alta con `domains` y `googleProfiles` |
| `PATCH /clients/:id` | admin | Edición. Si llegan `domains` o `googleProfiles`, **reemplazan** la lista completa, en una transacción |

- **Respuestas por rol.** Un member recibe solo `{ id, name, domains, googleProfiles }`: no ve contacto, teléfono, email, CUIT, mantenimiento, estado, responsable, último pago ni observaciones. Son dos schemas en `shared`, `clientSchema` (completo) y `clientLimitedSchema`. La API arma la respuesta limitada desde cero; no borra campos de la completa.
- **No se borran clientes:** pasan a `baja`.

### 3. Proyectos

**Tabla `projects`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `client_id` | `uuid` → `clients.id` nullable | `on delete set null` |
| `name` | `text` | Obligatorio |
| `description` | `text` nullable | |
| `type` | enum `project_type` | `web` · `mobile` · `web_mobile` (CodeDesk: Web, Mobile, Web + Mobile). Por defecto `web` |
| `status` | enum `project_status` | `activo` · `pausado` · `finalizado`. Por defecto `activo` |
| `color` | `text` | HEX `#RRGGBB` en mayúsculas |
| `logo_url` | `text` nullable | Sin subida de archivos en este PR |
| `archived_at` | `timestamptz` nullable | |
| `created_at`, `updated_at` | `timestamptz` | |

**`project_members`:** `project_id` y `user_id` (PK compuesta, los dos con cascade).

**Endpoints**

| Método y ruta | Acceso | Descripción |
| --- | --- | --- |
| `GET /projects` | admin: todos (`?archived=true` incluye archivados). member: asignados, no archivados | Filtros: `?status=`, `?clientId=` |
| `GET /projects/:id` | admin o asignado | Con `client: { id, name } \| null`, `members: [{ id, name }]` y conteo de tareas por estado |
| `POST /projects` | admin | Alta |
| `PATCH /projects/:id` | admin; asignado solo `name`, `description`, `type`, `status`, `color` | Si un member manda otro campo (`clientId`, `archived`): `403` |
| `PUT /projects/:id/members` | admin | Reemplaza los miembros: `{ userIds }`. Usuarios existentes |

- **Archivar:** `PATCH { archived: true }` (solo admin) pone `archived_at`; `false` lo saca. Los proyectos archivados no se borran.

### 4. Tareas

**Tabla `tasks`**

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `project_id` | `uuid` → `projects.id` | `on delete cascade` |
| `title` | `text` | Obligatorio, hasta 200 caracteres |
| `description` | `text` nullable | Hasta 5000 |
| `status` | enum `task_status` | `en_progreso` · `pendiente` · `pausada` · `completada` (columnas de CodeDesk). Por defecto `en_progreso` |
| `priority` | enum `task_priority` nullable | `alta` · `media` · `baja`. Null = sin prioridad |
| `due_date` | `date` nullable | |
| `position` | `double precision` | Orden dentro de su columna (ver abajo) |
| `checklist` | `jsonb` | `[{ id, text, done }]`, hasta 100 ítems; `text` de 1 a 500 caracteres. Por defecto `[]` |
| `assignee_id` | `uuid` → `users.id` nullable | `on delete set null` |
| `created_by` | `uuid` → `users.id` | Lo pone la API con el usuario de la sesión |
| `created_at`, `updated_at` | `timestamptz` | |

Índice por `(project_id, status, position)`.

**Endpoints**

| Método y ruta | Acceso | Descripción |
| --- | --- | --- |
| `GET /tasks` | Tareas visibles (ver Permisos) | Tablero global de `/tareas`. Filtros: `?projectId=`, `?status=`, `?assigneeId=`, `?mine=true` (las asignadas a mí), `?q=` (título, descripción o checklist). Cada tarea trae `project: { id, name, color }` |
| `GET /projects/:id/tasks` | admin o miembro del proyecto | Tablero del proyecto |
| `POST /projects/:id/tasks` | admin o miembro del proyecto | Se crea arriba de su columna |
| `PATCH /tasks/:id` | admin, miembro del proyecto o responsable de la tarea | Cualquier campo salvo `project_id` y `created_by`, incluido el responsable |
| `DELETE /tasks/:id` | admin o miembro del proyecto | Borrado real |
| `PATCH /tasks/order` | Cada tarea tiene que ser editable | Mueve o reordena en lote: `{ items: [{ id, status, position }] }`, en una transacción |

- **Orden:** `position` es un número con decimales y ordena las tareas **dentro de su proyecto y su columna**. Para mover una tarea entre otras dos, el front manda el promedio de sus posiciones, como en CodeDesk. Solo se actualizan las tareas que se mueven, así que reordenar no pisa el orden de tareas que un member no ve. Si alguna tarea del lote no es editable, falla todo el lote con `404`.
- **Proyectos archivados:** `GET /tasks` no incluye sus tareas, tampoco para admin. Un admin las ve desde `GET /projects/:id/tasks`.
- **Tablero global (`/tareas`):** en cada columna, las tareas se muestran **agrupadas por proyecto** y, dentro de cada proyecto, en su orden. `GET /tasks` las devuelve ya ordenadas por nombre de proyecto, estado y `position`.
- **Responsable:**
  - `assigneeId` tiene que ser un usuario activo con la invitación aceptada, admin o member, sea o no miembro del proyecto. Si no, `400 VALIDATION_ERROR`.
  - Lo puede cambiar quien puede editar la tarea, incluido el responsable actual: así devuelve el trabajo a un admin o se lo pasa a otro empleado.
  - Si alguien deja de ser miembro del proyecto, sus tareas conservan el responsable, y las sigue viendo por ser el responsable.
- **Checklist:** se manda completo en `PATCH` (reemplaza). El `id` de cada ítem lo genera el front y se valida como string de hasta 50 caracteres.

PR 7 usa estos endpoints. Este PR deja la tabla `tasks` lista para que la sección de notas, enlaces y credenciales de CodeDesk sume otras tablas más adelante, sin tocar esta.

### 5. Contrato compartido (`packages/shared`)

- **Enums** como constantes con su `z.enum` (mismo patrón que `ROLES`):
  - `MAINTENANCE_TYPES`
  - `CLIENT_STATUSES`
  - `PROJECT_TYPES`
  - `PROJECT_STATUSES`
  - `TASK_STATUSES`
  - `TASK_PRIORITIES`
- **Etiquetas en español para la UI:** `TASK_STATUS_LABELS`, por ejemplo `en_progreso` → "En progreso".
- **Requests y responses** de cada endpoint. Los de cliente incluyen `clientSchema` y `clientLimitedSchema`.
- **Códigos de error nuevos:** `FORBIDDEN`, `EMAIL_TAKEN`, `DOMAIN_TAKEN`, `SELF_CHANGE`, `INVALID_INVITATION` e `INVITATION_NOT_PENDING`.

### 6. Validación

- Todos los bodies y query params se validan con los schemas de `shared` (`400 VALIDATION_ERROR`).
- Los ids de la URL que no son uuid responden `404`. No dan `500` ni revelan nada.
- Las listas no se paginan en esta fase: son decenas de registros. Si crecen, se agrega paginación por cursor sin romper el contrato.

## Fuera de alcance

- Pantallas (PRs 6 y 7).
- Subida de logos de proyecto. `logo_url` queda en la tabla y se completa cuando haya un storage propio. Firebase no se usa.
- Notas, enlaces, credenciales, bases de datos y pagos por proyecto (secciones de CodeDesk): specs propias más adelante.
- Rol `client` y acceso de clientes al panel.
- Historial de cambios de tareas y comentarios.
- Avisos por email cuando a alguien le asignan una tarea.
- Pantalla de invitación (`/invitacion/:token`): PR 6.

## Tests (contra la base de tests)

**Permisos.** Un test por endpoint, como pide la spec 000:

- **Sin sesión:** `401` en todos.
- **member en endpoints solo de admin:** `403`.
  - `GET /users`, `POST /users`, `POST /users/:id/invitation`, `PATCH /users/:id`, `PUT /users/:id/projects`;
  - `POST /clients`, `PATCH /clients/:id`;
  - `POST /projects`, `PUT /projects/:id/members`;
  - `PATCH /projects/:id` con `clientId` o `archived`.
- **member fuera de sus proyectos:** `404`.
  - `GET /clients/:id`, `GET /projects/:id`, `PATCH /projects/:id`;
  - `GET` y `POST /projects/:id/tasks`;
  - `PATCH` y `DELETE /tasks/:id` de una tarea que no tiene asignada;
  - un lote de `PATCH /tasks/order` con una tarea ajena.
- **member en listados:**
  - `GET /clients` devuelve solo los clientes de sus proyectos, con los campos limitados. El test verifica que **no** estén `taxId`, `notes`, `phone` ni `lastPaymentDate`;
  - `GET /projects` y `GET /tasks` devuelven solo lo asignado y no archivado.
- **admin:** ve todo, incluidos los archivados con `?archived=true`.
- **Proyecto archivado:** un member asignado deja de verlo, junto con sus tareas.
- **Usuario desactivado:** su sesión abierta da `401` en un endpoint de recursos.

**Usuarios e invitaciones**
- La invitación crea el usuario sin contraseña, con el rol elegido, y manda el enlace.
- Mientras está pendiente, no puede entrar.
- Aceptar: con una contraseña débil, `400`; con una válida, después entra con esa contraseña.
- El enlace vence a las 48 h y es de un solo uso.
- Reenviar invalida el enlace anterior. Si ya aceptó, `409`.
- Un token de recupero no sirve para aceptar una invitación, ni al revés.
- El admin cambia el rol antes y después de que acepte.
- Email duplicado con otras mayúsculas: `409`.
- Desactivar revoca las sesiones.
- Un admin no puede desactivarse ni quitarse el rol a sí mismo.
- Cambiar el rol de un member a admin le da acceso inmediato.

**Clientes**
- Varios dominios y fichas.
- Un solo dominio principal.
- Dominio repetido en otro cliente: `409`.
- CUIT inválido: `400`.
- `PATCH` con `domains` reemplaza la lista.
- El responsable tiene que ser un admin activo.
- Filtros por estado, mantenimiento y responsable.

**Proyectos**
- Alta, edición, archivar y desarchivar.
- Asignar miembros por los dos lados (`PUT /projects/:id/members` y `PUT /users/:id/projects`) da el mismo resultado.
- El color se normaliza a mayúsculas.

**Tareas**
- Crear con los valores por defecto: `en_progreso`, arriba de su columna.
- Un member crea una tarea en su proyecto y la asigna a un admin y a otro member que **no** es miembro del proyecto.
- Ese responsable externo:
  - ve la tarea en `GET /tasks` y la puede editar y reasignar;
  - no ve el proyecto (`404`) ni sus otras tareas;
  - no la puede borrar.
- Después de reasignarla, el responsable anterior deja de verla.
- `GET /team` para un member: `200`, solo `id` y `name`, sin invitaciones pendientes ni usuarios inactivos.
- Asignar a un usuario inactivo o con invitación pendiente: `400`.
- `GET /tasks` devuelve el orden proyecto → estado → `position`.
- Editar el estado, la prioridad, la fecha límite y el checklist.
- Reordenar en lote y mover entre columnas.
- `created_by` lo pone la API aunque el body traiga otro.
- La búsqueda `q` encuentra texto del checklist.

## Criterios de aceptación

- [ ] Martin y Ema (admin) ven y gestionan todos los clientes, proyectos y tareas por la API.
- [ ] Un member (Brenda o Aure) ve solo sus proyectos y tareas, y solo los clientes de esos proyectos con los campos limitados, llamando a la API directamente.
- [ ] Un admin invita usuarios con su rol, cambia roles, desactiva y asigna proyectos por la API. El invitado elige su contraseña desde el enlace.
- [ ] Un member crea tareas en sus proyectos y las asigna a cualquier persona del equipo. El responsable ve y edita esa tarea aunque no sea miembro del proyecto.
- [ ] Clientes con varios dominios y fichas de Google, tipo de mantenimiento, estado, responsable y fecha de último pago.
- [ ] Tareas con estados, prioridad, fecha límite, checklist y orden, compatibles con el tablero de CodeDesk.
- [ ] Un test de permisos por endpoint.
- [ ] Migración nueva generada con `db:generate`.
- [ ] Lint, typecheck y tests en verde.

## Decisiones

1. **Alta de usuarios:** por invitación por email. El usuario elige su contraseña y el rol queda fijado desde la invitación; el admin lo puede cambiar cuando quiera.
2. **Tablero `/tareas`:** agrupado por proyecto y, dentro de cada proyecto, en su orden.
3. **Dominios:** un dominio pertenece a un solo cliente.
4. **Tareas entre empleados:** un member crea tareas en sus proyectos y las asigna a cualquier persona del equipo (admin o member), para devolver trabajo o pedirlo. El responsable ve y edita esa tarea aunque no sea miembro del proyecto.
