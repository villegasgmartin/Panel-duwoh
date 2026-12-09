---
id: 007-api-rol-cliente
autor: martin
estado: done            # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-10
depende-de: specs/005-api-recursos/spec.md
pr: "feat(api): rol client"   # PR 5b: después del PR 5, antes del front
---

# API rol `client` — avance de proyecto en solo lectura para el cliente

## Objetivo

Que el cliente de Duwoh pueda ver **cómo va su proyecto** sin tener que preguntar: en qué estado está, cuánto falta y la fecha prevista de cada tarea, como una barra de progreso.

Lo que ve es un resumen. No ve:

- la descripción ni el checklist de las tareas;
- quién trabaja en cada una;
- nada de lo que el equipo se escribe internamente.

Además, **solo ve las tareas que el equipo marcó como visibles para el cliente**.

La spec 000 dejaba el rol `client` para más adelante ("el modelo debe permitir agregar más adelante un rol `client` sin rediseñar tablas"). Esta spec lo agrega sobre lo que hizo el PR 5.

## Decisiones

1. **Spec y PR aparte.** El PR 5 se mergea como está y esto va en un PR propio, después del PR 5 y antes del front.
2. **Acceso con cuenta y contraseña.** Al cliente se lo invita por email como a un empleado: elige su contraseña desde el enlace y entra por el login normal. Reusa todo lo del PR 3 y del PR 5: sesión de 8 h, recupero de contraseña y desactivación. No hay un segundo mecanismo de acceso (enlace con clave).
3. **Solo los proyectos a los que se lo invita.** Un admin lo agrega a proyectos puntuales. No ve automáticamente todos los proyectos de su empresa.
4. **Solo las tareas marcadas.** Cada tarea tiene un tilde "visible para el cliente", que por defecto está apagado.

## Permisos

| Recurso | `admin` | `member` | `client` |
| --- | --- | --- | --- |
| Endpoints del PR 5 (usuarios, clientes, proyectos, tareas, `GET /team`) | Según PR 5 | Según PR 5 | **Nada (`403`)** |
| Avance (`/portal/...`) | Todos los proyectos no archivados | Sus proyectos no archivados | Los proyectos a los que fue invitado, no archivados |
| Marcar una tarea como visible para el cliente | Sí | Solo en sus proyectos: el responsable externo de una tarea edita la tarea, pero no su visibilidad (`403`) | No |
| `/me`, cambio y recupero de contraseña, logout | Sí | Sí | Sí |

- Un proyecto fuera del alcance responde **`404`**, igual que en el PR 5.
- Un admin y un member también pueden usar `/portal`, para ver exactamente lo que ve el cliente antes de mostrárselo.
- **El rol no cambia entre `client` y el equipo.** Un `client` no puede pasar a `admin` o `member`, ni al revés: `409 ROLE_CHANGE_NOT_ALLOWED`. Son tipos de cuenta distintos; si hace falta, se crea otro usuario. Entre `admin` y `member` se sigue cambiando como en el PR 5.

**Implementación.**

- Un preHandler `requireStaff` (admin o member) en todas las rutas de recursos del PR 5. Así un `client` no hereda nada del rol `member` por error.
- Las invitaciones de un cliente a proyectos van en una **tabla separada** de `project_members`, para que ninguna consulta del equipo lo trate como miembro.

## Alcance

### 1. Modelo de datos

| Cambio | Detalle |
| --- | --- |
| Enum `user_role` | Suma el valor `client`. En `packages/shared`, `ROLES` pasa a `['admin', 'member', 'client']` |
| Tabla nueva `project_viewers` | `project_id` (cascade) y `user_id` (cascade), con PK compuesta. Solo usuarios con rol `client` |
| `tasks.visible_to_client` | `boolean`, por defecto `false` |

Migración nueva con `db:generate`.

### 2. Usuarios client (endpoints del PR 5, solo admin)

- **Invitar:** `POST /users` con `role: 'client'`. El mismo flujo de invitación del PR 5 (48 h, un solo uso), con un email propio: "Te invitaron a seguir el avance de tu proyecto en el Panel Duwoh".
- **Asignar proyectos:** `PUT /users/:id/projects`.
  - Si el usuario es `client`, escribe en `project_viewers`; si no, en `project_members`, como hasta ahora.
  - `GET /users` muestra en `projects` los proyectos que corresponden a cada uno.
- **Del lado del proyecto:** `PUT /projects/:id/viewers` con `{ userIds }` reemplaza los clientes invitados al proyecto (solo admin).
  - Todos los ids tienen que ser usuarios con rol `client`; si no, `400`.
  - `PUT /projects/:id/members` pasa a rechazar usuarios `client` con `400`.
- **Detalle del proyecto:** `GET /projects/:id` suma `viewers: [{ id, name }]`, para que el admin vea qué clientes lo siguen.
- **Exclusiones:**
  - `GET /team` no incluye clientes, así que no se les asignan tareas;
  - un `client` no puede ser responsable de un cliente ni de una tarea.

### 3. Tareas visibles

- `visibleToClient` se suma a los schemas de crear y editar tareas, y a la respuesta.
- Lo editan quienes pueden editar la tarea, según el PR 5.
- Si una tarea visible pasa a no visible, desaparece del avance del cliente en el request siguiente.

### 4. Avance (`/portal`)

| Método y ruta | Descripción |
| --- | --- |
| `GET /portal/projects` | Los proyectos que el usuario puede ver en modo avance, con el resumen |
| `GET /portal/projects/:id` | El resumen y las tareas visibles |

**Resumen de un proyecto:**

```ts
{
  id, name, type, status, color, logoUrl,
  progress: { completed, total, percent },   // sobre las tareas visibles
  nextDueDate,                               // la fecha prevista más cercana entre las no completadas, o null
}
```

- `percent` = tareas visibles completadas ÷ tareas visibles × 100, **redondeado hacia abajo**: llega a 100 solo cuando están todas completas (199 de 200 da 99). Sin tareas visibles: `0`.
- `status` es el estado del proyecto (`activo` · `pausado` · `finalizado`), que funciona como la "etapa" general.

**Tareas del detalle:** solo `{ id, title, status, dueDate }`.

- Nunca incluyen descripción, checklist, prioridad, responsable, creador ni posición.
- Son schemas propios en `shared` (`portalProjectSchema` y `portalTaskSchema`). La API arma la respuesta desde cero, no recorta la de tareas.
- Se ordenan por estado (en progreso, pendiente, pausada, completada) y después por fecha prevista, con las tareas sin fecha al final.

El cliente no ve el nombre de su empresa en esta pantalla, ni los miembros del proyecto, ni otros clientes invitados.

### 5. Contrato compartido

- `ROLES` incluye `client`. `ROLE_LABELS`: Admin, Equipo, Cliente.
- Schemas nuevos:
  - `portalProjectSchema`, `portalProjectListResponseSchema`, `portalProjectDetailResponseSchema`;
  - `portalTaskSchema`;
  - `setProjectViewersRequestSchema`.
- `visibleToClient` en los schemas de tareas, y `viewers` en `projectSchema`.
- Código de error nuevo: `ROLE_CHANGE_NOT_ALLOWED`.

## Fuera de alcance

- Pantallas: el front redirige al `client` a su vista de avance y no le muestra el menú del panel. Se define en las specs del front (PRs 6 y 7).
- Acceso sin cuenta, con enlace y clave única (decisión 2).
- Que el cliente vea todos los proyectos de su empresa automáticamente (decisión 3).
- Comentarios del cliente, aprobaciones o mensajes al equipo.
- Avisos por email al cliente cuando cambia el avance.

## Tests

**Permisos**
- Un `client` con sesión recibe **`403`** en cada endpoint del PR 5: los 21 de la tabla de permisos de ese PR (incluido `GET /team`).
- `GET /portal/projects`:
  - un `client` ve solo los proyectos a los que fue invitado y no archivados;
  - un member ve los suyos;
  - un admin ve todos.
- `GET /portal/projects/:id` de un proyecto al que no fue invitado: `404`. De un proyecto archivado: `404`.
- Sin sesión: `401` en los dos endpoints de `/portal`.

**Datos expuestos**
- Las tareas del detalle tienen **exactamente** `id`, `title`, `status` y `dueDate`. El test lo verifica con las claves del objeto, para que no aparezcan otros campos por error.
- Solo aparecen las tareas con `visibleToClient`. Al desmarcar una, desaparece.
- `progress` y `nextDueDate` se calculan solo sobre las tareas visibles. Un proyecto sin tareas visibles da `percent: 0`.

**Usuarios**
- Invitar un `client`: el email es el de avance y, al aceptar, entra por el login.
- `PUT /users/:id/projects` de un `client` escribe en `project_viewers` y no lo convierte en miembro (no puede crear tareas: `403`).
- `PUT /projects/:id/members` con un `client`: `400`. `PUT /projects/:id/viewers` con un `member`: `400`.
- Cambiar el rol entre `client` y `member` o `admin`, en los dos sentidos: `409 ROLE_CHANGE_NOT_ALLOWED`.
- Un `client` no aparece en `GET /team` y no se le puede asignar una tarea (`400`).

## Criterios de aceptación

- [ ] Un admin invita a un cliente, lo suma a un proyecto y el cliente, después de elegir su contraseña, ve el avance de ese proyecto por la API.
- [ ] El cliente ve el estado del proyecto, el porcentaje de avance y el título, estado y fecha prevista de las tareas marcadas como visibles, y nada más.
- [ ] El cliente no puede usar ningún endpoint del equipo (`403`).
- [ ] Un test por endpoint para el rol `client`.
- [ ] Migración nueva generada con `db:generate`.
- [ ] Lint, typecheck y tests en verde.
