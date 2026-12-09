---
id: 008-web-secciones
autor: martin
estado: in-progress     # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/005-api-recursos, specs/006-web-base, specs/007-api-rol-cliente
pr: "feat(web): secciones"   # PR 7 de la spec 000, dividido en 7a y 7b
---

# Web secciones — usuarios, clientes, proyectos, tareas, inicio y avance

## Objetivo

Llenar las secciones que el PR 6 dejó como "Próximamente", contra la API real de los PRs 5 y 5b, reutilizando lo visual de CodeDesk (`legacy/codedesk/`):

- **Usuarios** (solo admin): invitar, reenviar invitación, cambiar rol, desactivar y asignar proyectos.
- **Clientes:** lista con filtros, ficha, alta y edición (admin), con dominios y fichas de Google.
- **Proyectos:** lista, detalle, alta y edición, miembros del equipo y clientes invitados.
- **Tareas:** tablero por columnas con arrastrar y soltar, checklist, responsable, prioridad, vencimiento y "visible para el cliente".
- **Inicio:** resumen del día para el equipo.
- **Avance:** la vista del cliente (`/avance`).

Al terminar, se borra `legacy/codedesk/`.

## Contexto

Es el **PR 7** de la [spec 000](../000-fundaciones/spec.md). CodeDesk tiene más de 6000 líneas en estas pantallas (Home 1317, Proyectos 1693, Tareas 1236, TaskCard 876, TaskDialogs 647). Para que se pueda revisar, el PR se divide en dos:

| PR | Contenido |
| --- | --- |
| **7a** `feat(web): usuarios y clientes` | Usuarios, Clientes, componentes de proyecto (`ProjectAvatar`, `ProjectSelect`) |
| **7b** `feat(web): proyectos, tareas, inicio y avance` | Proyectos, Tareas, Inicio, Avance. Borra `legacy/codedesk/` |

La CI con GitHub Actions va en su propia spec (009), junto al PR 7a.

## Reglas generales

- Cada sección vive en `pages/<sección>/` y se divide en componentes de menos de ~300 líneas.
- Las llamadas a la API van en `src/api/<recurso>.ts` y validan la respuesta con los schemas de `@duwoh/shared`. Los formularios validan con los schemas de request de `shared` antes de mandar.
- **El front oculta, la API decide.** Lo que un rol no puede hacer no se muestra (botones, campos, filtros), pero ningún permiso depende del front.
- Errores de la API: el `message` en el formulario o en un `Toast`. `404` en un detalle muestra "No encontrado" con un link a la lista (el member recibe `404` en lo que no es suyo).
- Datos: un hook por recurso (`useClients`, `useProject(id)`, …) con estado `loading` / `error` / `data` y `reload()`. Sin librería de caché en este PR.
- Filtros y búsqueda en la URL (`?status=activo&q=…`): recargar o compartir el link mantiene la vista.
- Textos de enums con etiquetas en español en `shared` (o en `web` si `shared` no las tiene), nunca el valor crudo (`en_progreso` → "En progreso").
- Fechas con `DateField` y `formatDate`. Las fechas sin hora se tratan como día local.

## Alcance

### 1. Usuarios (`/usuarios`, solo admin) — PR 7a

- Lista de `GET /users`: nombre, email, rol, estado (activo · desactivado · invitación pendiente) y proyectos. Filtros por rol y estado, búsqueda por nombre o email.
- **Invitar:** diálogo con nombre, email y rol (`admin` · `member` · `client`) → `POST /users`. Toast "Invitación enviada".
- **Reenviar invitación** (solo si está pendiente) → `POST /users/:id/invitation`.
- **Editar:** nombre, email, rol y activo → `PATCH /users/:id`.
  - El selector de rol no ofrece pasar entre `client` y el equipo (la API responde `409 ROLE_CHANGE_NOT_ALLOWED`).
  - No se puede editar el propio rol ni desactivarse (la API responde `SELF_CHANGE`): esas opciones aparecen deshabilitadas en la fila propia.
  - Desactivar pide confirmación ("cierra sus sesiones").
- **Asignar proyectos:** selector múltiple de proyectos → `PUT /users/:id/projects`. Para un `client`, el texto dice "Proyectos que puede seguir".

### 2. Clientes (`/clientes`, `/clientes/:id`) — PR 7a

- **Lista** (`GET /clients`): nombre, dominio principal y, para admin, estado, mantenimiento, responsable y último pago.
  - Búsqueda por nombre o dominio, para todos.
  - Filtros por estado, mantenimiento y responsable: solo admin (a un member la API le responde `403`).
  - La respuesta trae `view: 'full' | 'limited'`; la pantalla se arma según `view`, no según el rol.
- **Ficha** (`GET /clients/:id`): datos, dominios (con link y copiar), fichas de Google y, para admin, sus proyectos.
- **Alta y edición** (solo admin): `POST /clients` y `PATCH /clients/:id`.
  - Dominios: lista editable con uno marcado como principal. `409 DOMAIN_TAKEN` se muestra en el dominio repetido.
  - CUIT: se valida con `taxIdSchema` (11 dígitos y verificador).
  - Responsable: solo admins activos.
  - Fecha de último pago: se carga a mano (hasta la fase de finanzas).
- No hay borrar: se cambia el estado a `baja`.

### 3. Componentes de proyecto — PR 7a

Se portan de CodeDesk `ProjectAvatar` (color, logo o iniciales) y `ProjectSelect` (selector con avatar), tipados con `Project` de `shared`.

### 4. Proyectos (`/proyectos`, `/proyectos/:id`) — PR 7b

- **Lista** (`GET /projects`): tarjetas con avatar, cliente, tipo, estado, miembros y conteo de tareas por estado.
  - Filtros por estado y cliente. Admin: interruptor "Mostrar archivados".
- **Detalle** (`GET /projects/:id`): datos, cliente, miembros, clientes invitados (`viewers`) y el tablero del proyecto (`GET /projects/:id/tasks`, mismo tablero que `/tareas`).
- **Alta** (admin): nombre, cliente, tipo, estado, color, descripción y logo (URL) → `POST /projects`.
- **Edición:**
  - admin: todo, incluido archivar;
  - miembro asignado: solo `name`, `description`, `type`, `status`, `color` (`PROJECT_MEMBER_EDITABLE_FIELDS`); el resto de los campos no aparece.
- **Equipo** (admin): `PUT /projects/:id/members` con usuarios `admin`/`member`.
- **Clientes invitados** (admin): `PUT /projects/:id/viewers` con usuarios `client`, y un link "Ver como cliente" que abre `/avance/:id`.
- **Colores:** la paleta de CodeDesk se reemplaza por una que incluya el violeta y el menta de Duwoh. El color por defecto de `shared` (`DEFAULT_PROJECT_COLOR`, hoy azul de CodeDesk) pasa a violeta Duwoh `#2E1941`.

### 5. Tareas (`/tareas` y tablero de cada proyecto) — PR 7b

- **Tablero** de 4 columnas (`en_progreso` · `pendiente` · `pausada` · `completada`).
  - En `/tareas` (`GET /tasks`), cada columna agrupa por proyecto, en el orden que devuelve la API.
  - Filtros: proyecto, responsable, "solo mías" (`?mine=true`) y búsqueda (`?q=`). Viven en la URL.
- **Arrastrar y soltar** con `@dnd-kit/core` + `@dnd-kit/sortable`, entre columnas y dentro de una columna.
  - La nueva `position` es el promedio entre la tarea de arriba y la de abajo (o ±1 en los bordes), como en CodeDesk. Se manda `PATCH /tasks/order` con solo las tareas movidas.
  - Actualización optimista: si la API falla, la tarea vuelve a su lugar y se muestra el error.
  - En celular, además del arrastre, el menú de la tarjeta tiene "Mover a…".
- **Tarjeta:** título, proyecto (en `/tareas`), prioridad, vencimiento (vencida en rojo, vence hoy en ámbar), responsable (iniciales), progreso del checklist y un ícono si es visible para el cliente.
- **Crear y editar** (diálogo): título, descripción, estado, prioridad, vencimiento, responsable (`GET /team`), checklist y "Visible para el cliente".
  - Crear desde una columna la pone arriba de esa columna (`POST /projects/:id/tasks`).
  - "Visible para el cliente" solo aparece si el usuario es admin o miembro del proyecto (al responsable externo la API le responde `403`).
- **Checklist:** agregar, editar, tildar, borrar y reordenar. Tildar desde la tarjeta guarda al instante (`PATCH /tasks/:id`).
- **Borrar** (admin o miembro del proyecto) con `ConfirmDialog`.

### 6. Inicio (`/`) — PR 7b

Resumen para el equipo, armado con los endpoints existentes (sin endpoints nuevos):

- `StatsGrid`: mis tareas en progreso, mis tareas vencidas, vencen esta semana, proyectos activos.
- "Mis tareas para hoy": las asignadas a mí que vencen hoy o están vencidas, con link al tablero.
- "Próximos vencimientos": las tareas de mis proyectos que vencen en los próximos 7 días.
- Para admin, "Clientes sin pago reciente": clientes activos con último pago de hace más de 35 días o sin cargar.

De la Home de CodeDesk no entran los bloques de pagos, notas ni informes.

### 7. Avance (`/avance`, `/avance/:id`) — PR 7b

- Lista (`GET /portal/projects`): tarjeta por proyecto con avatar, estado, barra de progreso (`percent`, nunca redondeado hacia arriba) y próxima fecha prevista.
- Detalle (`GET /portal/projects/:id`): la barra y la lista de tareas visibles con estado y fecha prevista, en el orden que devuelve la API.
- Solo lectura. Para el cliente es la única sección; el equipo la usa para "ver como cliente".
- Sin proyectos: `EmptyState` "Todavía no tenés proyectos para seguir".

### 8. Limpieza — PR 7b

- Se borra `legacy/codedesk/` y su mención en `AGENTS.md`.

## Fuera de alcance

- Finanzas, cobros e importación del Excel `PAGOS_2026.xlsx` (fase de finanzas, spec propia).
- Subida de archivos (logos por URL).
- Notas, enlaces, credenciales, informes y "base de datos" de CodeDesk.
- Notificaciones y actualización en tiempo real (otra pestaña ve los cambios al recargar).
- Login con Google (spec 004, en pausa).

## Tests (Vitest + Testing Library)

Con la capa `api/` mockeada; los permisos reales ya los prueba la API.

- **Usuarios:** invitar llama a `POST /users` con lo cargado; la fila propia no permite cambiar rol ni desactivarse; un `client` no ofrece roles del equipo.
- **Clientes:** un member no ve filtros de admin ni campos privados (`view: 'limited'`); el formulario marca un dominio principal y muestra `DOMAIN_TAKEN` en el dominio.
- **Proyectos:** un member asignado solo ve los campos que puede editar; "Mostrar archivados" solo para admin.
- **Tareas:**
  - cálculo de `position` al mover (medio, arriba, abajo, columna vacía);
  - si `PATCH /tasks/order` falla, la tarea vuelve a su lugar;
  - "Visible para el cliente" no aparece para el responsable externo;
  - tildar un ítem del checklist manda el checklist completo.
- **Inicio:** el armado de "vencidas", "hoy" y "esta semana" con fechas fijas.
- **Avance:** la barra muestra `percent` tal cual; sin proyectos muestra el estado vacío.
- Filtros en la URL: recargar mantiene los filtros.

## Criterios de aceptación

- [ ] Un admin invita, edita, desactiva y asigna proyectos desde `/usuarios`.
- [ ] Clientes con varios dominios y fichas de Google, tipo de mantenimiento, estado, responsable y último pago, editables por admin.
- [ ] Un member ve solo sus clientes (datos limitados), proyectos y tareas.
- [ ] Tablero de tareas: crear, editar, mover entre columnas, reordenar y checklist funcionan, en escritorio y en celular.
- [ ] Un cliente invitado ve en `/avance` solo sus proyectos y las tareas visibles.
- [ ] Cada sección tiene su URL; recargar no saca de la sección ni pierde los filtros.
- [ ] `legacy/codedesk/` borrado.
- [ ] Lint, typecheck y tests en verde.
