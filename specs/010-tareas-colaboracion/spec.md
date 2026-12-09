---
id: 010-tareas-colaboracion
autor: martin
estado: done            # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/005-api-recursos, specs/008-web-secciones
pr: "feat: comentarios, imágenes y tiempo en tareas"   # PR 9, dividido en 9a (API) y 9b (web)
---

# Tareas — comentarios, imágenes y registro de tiempo

## Objetivo

Que la tarea sea el lugar donde el equipo trabaja, al estilo ClickUp:

- **Comentarios:** el equipo conversa dentro de cada tarea.
- **Imágenes:** adjuntar capturas a la tarea o a un comentario, subidas a Cloudinary.
- **Tiempo:** cada persona arranca, pausa y frena un cronómetro en la tarea en la que trabaja. El admin ve cuánto tiempo se dedicó a cada tarea, proyecto y persona, y puede corregir registros.

## Contexto

El tablero de la spec 008 ya cubre estado, checklist, responsable y visibilidad. Lo que falta es la parte colaborativa. Este trabajo es el **PR 9** y se divide en dos, para que se pueda revisar:

| PR | Contenido |
| --- | --- |
| 9a | API: tablas, migración, endpoints, firma de Cloudinary y tests de permisos |
| 9b | Web: panel de la tarea, cronómetro global, totales y sección Tiempo |

El deploy pasa a ser la spec 011.

## Permisos

Los **clientes nunca** ven comentarios, imágenes ni tiempos: para ellos, todos estos endpoints responden 403 (como el resto de las rutas del equipo, por `requireStaff`), también en tareas "visibles para el cliente". `/avance` no cambia.

| Acción | Quién |
| --- | --- |
| Leer comentarios e imágenes de una tarea | Quien puede ver la tarea (admin, miembro del proyecto o responsable externo) |
| Comentar y adjuntar imágenes | Lo mismo, solo si el proyecto no está archivado |
| Editar un comentario | Solo su autor |
| Borrar un comentario o una imagen | Su autor o un admin |
| Usar el cronómetro en una tarea | Quien puede ver la tarea, solo si el proyecto no está archivado |
| Ver el total de tiempo de una tarea | Quien puede ver la tarea |
| Ver el desglose por persona de una tarea | Admin. Los demás ven solo sus propios registros |
| Crear, editar o borrar registros de tiempo a mano | Cada uno los suyos; el admin los de todos |
| Sección Tiempo y totales por proyecto o persona | Solo admin |

Como siempre, la API es la que niega. Cada endpoint lleva su test de permisos, cubriendo los tres roles y el responsable externo.

## Alcance

### 1. Comentarios

**Tabla `task_comments`:**

| Columna | Tipo |
| --- | --- |
| `id` | uuid |
| `task_id` | uuid → `tasks`, `on delete cascade` |
| `author_id` | uuid → `users` |
| `body` | text, de 1 a 5000 caracteres después de `trim` |
| `created_at`, `edited_at` | timestamptz; `edited_at` es null hasta la primera edición |

**Endpoints:**

- `GET /tasks/:id/comments`: devuelve los comentarios del más viejo al más nuevo, cada uno con su autor (`id`, `name`) y sus imágenes.
- `POST /tasks/:id/comments` con `{ body }`.
- `PATCH /comments/:id` con `{ body }`: solo el autor. Guarda `edited_at`.
- `DELETE /comments/:id`: el autor o un admin. Borra también sus imágenes, en la base y en Cloudinary.

El texto es plano: respeta los saltos de línea y convierte las URLs en links. No hay Markdown, menciones ni reacciones.

**Actividad en el panel.** Junto a los comentarios se muestran, en gris, los cambios de la tarea que ya existen: creación, cambio de estado y cambio de responsable. Para eso se agrega `task_events` (`task_id`, `actor_id`, `type`, `from`, `to`, `created_at`), que se escribe cuando se crea la tarea y en `PATCH /tasks/:id` y `/tasks/order` si cambia el estado o el responsable. `GET /tasks/:id/comments` devuelve comentarios y eventos mezclados en orden cronológico, cada elemento con `kind: 'comment' | 'event'`.

### 2. Imágenes (Cloudinary)

**Configuración.** Se agregan tres variables de entorno: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`. Se validan con Zod: van las tres o ninguna, y se suman a `.env.example` sin valor. Sin ellas, la subida queda apagada: los endpoints de firma responden `503 UPLOADS_DISABLED` y el front no muestra el botón de adjuntar. El secreto nunca sale de la API ni aparece en logs.

**`GET /features`** (requiere sesión) devuelve `{ uploads: boolean }`, para que el front sepa si mostrar el botón.

**Flujo de subida** (el archivo no pasa por la API):

1. El front pide `POST /tasks/:id/attachments/signature`. La API verifica el permiso y devuelve `{ cloudName, apiKey, timestamp, signature, folder, allowedFormats }`, con `folder = panel-duwoh/tasks/<taskId>`. La firma vale 10 minutos.
2. El front sube el archivo directo a Cloudinary con esos datos.
3. El front registra la imagen con `POST /tasks/:id/attachments` y `{ publicId, version, signature, width, height, bytes, format, commentId? }`. La API verifica la firma que devolvió Cloudinary (`public_id` + `version` firmados con el secreto) y que `publicId` esté dentro de la carpeta de esa tarea. Si `commentId` viene, tiene que ser un comentario de esa misma tarea y del mismo autor.

**Tabla `task_attachments`:**

| Columna | Tipo |
| --- | --- |
| `id` | uuid |
| `task_id` | uuid → `tasks`, cascade |
| `comment_id` | uuid → `task_comments`, cascade, null si es de la tarea |
| `uploaded_by` | uuid → `users` |
| `public_id` | text, único |
| `url` | text, la `secure_url` |
| `width`, `height`, `bytes` | integer |
| `format` | text |
| `created_at` | timestamptz |

**Reglas:**

- Solo imágenes: `jpg`, `png`, `webp` y `gif`, de hasta 10 MB. El front lo chequea antes de subir; la API rechaza el registro si `bytes` o `format` no cumplen.
- Como máximo 20 imágenes por tarea.
- `DELETE /attachments/:id` (autor o admin) borra el registro y llama a `destroy` de Cloudinary. Si Cloudinary falla, el registro se borra igual y el error queda en el log. Al borrar una tarea se borra su carpeta, con el mismo criterio.
- Las imágenes se sirven con una transformación de Cloudinary: miniatura de `w_400` en el panel, original al abrirla.

**En la web:**

- Botón de adjuntar en la tarea y en la caja de comentario.
- Pegar una imagen con Cmd/Ctrl+V en el comentario también la sube.
- Galería de miniaturas en la tarea.
- Visor a pantalla completa al hacer click, con link "Abrir original".

### 3. Registro de tiempo

**Tabla `time_entries`:**

| Columna | Tipo |
| --- | --- |
| `id` | uuid |
| `task_id` | uuid → `tasks`, cascade |
| `user_id` | uuid → `users` |
| `started_at` | timestamptz |
| `ended_at` | timestamptz, null mientras corre |
| `source` | `'timer' \| 'manual'` |
| `note` | text opcional, hasta 500 caracteres |
| `created_at`, `updated_at` | timestamptz |

Un índice único parcial (`user_id` donde `ended_at is null`) garantiza que cada persona tenga **un solo cronómetro corriendo**.

**Cronómetro:**

- `GET /timer`: el registro que tengo corriendo, con la tarea y el proyecto (`id`, `name`, `color`), o `null`.
- `POST /tasks/:id/timer/start` (play): si ya tenía uno corriendo en otra tarea, lo cierra en ese momento, y abre uno nuevo. Hacer play en la misma tarea no cambia nada y devuelve el registro actual.
- `POST /timer/pause`: cierra el registro que tengo corriendo. Si no hay ninguno, responde 409 `NO_RUNNING_TIMER`.
- **Stop** es el mismo `POST /timer/pause` del lado de la API. La diferencia está en el front: después de frenar, pregunta "¿Marcar la tarea como completada?" y, si la respuesta es sí, hace `PATCH /tasks/:id` con `status: 'completada'`. Stop también funciona con el cronómetro en pausa: en ese caso solo hace la pregunta.
- Las horas las pone el servidor; el cliente nunca manda `started_at` ni `ended_at` en el cronómetro.

**Registros a mano y correcciones:**

- `GET /tasks/:id/time-entries`: el admin ve todos los registros; el resto ve solo los suyos. Incluye `totalSeconds` de la tarea, que todos pueden ver.
- `POST /tasks/:id/time-entries` con `{ startedAt, endedAt, note? }` y `source: 'manual'`.
- `PATCH /time-entries/:id` con `{ startedAt?, endedAt?, note? }`: cada uno los suyos, el admin todos. Un registro que está corriendo no se puede editar; primero hay que pausarlo.
- `DELETE /time-entries/:id`: lo mismo.
- **Validaciones:**
  - `endedAt` tiene que ser posterior a `startedAt` y no puede estar en el futuro.
  - Un registro dura como máximo 16 h.
  - No se puede pisar otro registro de la misma persona; si pasa, se responde 409 `TIME_ENTRY_OVERLAP`.

**Totales en lo que ya existe:**

- `Task` suma `trackedSeconds` (registros cerrados más el que corre, hasta ahora). Se calcula en la consulta de tareas que ya existe, con una subconsulta agregada.
- El portal (`/portal`) no incluye este campo.

**Reporte (solo admin):**

- `GET /time-report?from&to&projectId&userId&clientId&groupBy=project|user|task|day`.
- Devuelve `{ totalSeconds, groups: [{ key, label, seconds }] }` más los registros del rango, paginados de a 100.
- `from` y `to` son fechas `YYYY-MM-DD` en la zona de Argentina (`America/Argentina/Buenos_Aires`). Si no vienen, se usan los últimos 30 días.
- Un registro que cruza el borde del rango cuenta solo la parte que cae adentro.

**Casos borde:**

- Al desactivar un usuario, se cierra su cronómetro en ese momento.
- Al archivar un proyecto, se cierran los cronómetros que corren en sus tareas.
- Al borrar una tarea, se borran sus registros (cascade). Desde la web, la confirmación de borrado avisa cuánto tiempo registrado se pierde.
- Si una persona pierde acceso a una tarea, su cronómetro se cierra la próxima vez que llama a `/timer` y lo que ya registró se conserva.

### 4. Web

**Panel de la tarea.** El `TaskDialog` de crear sigue igual. Al abrir una tarea que ya existe, se usa un panel ancho de dos columnas, como en ClickUp; en celular es pantalla completa con pestañas.

- **Izquierda:** los campos de hoy, la galería de imágenes y el bloque **Tiempo**. Ese bloque tiene:
  - Play, pausa y stop.
  - El total de la tarea en mono.
  - Mis registros, con "Agregar tiempo a mano".
  - Para admin, el desglose por persona.
- **Derecha:** la actividad (comentarios y eventos) y la caja de comentario, con adjuntar y pegar imagen. Cmd/Ctrl+Enter envía el comentario.
- Para cerrar el panel se usa Esc o un click afuera. Si hay un comentario sin enviar, pide confirmación antes de cerrar.
- El panel tiene su URL (`?tarea=<id>`) en `/tareas` y en `/proyectos/:id`, para poder compartir el link.

**Cronómetro global.**

- **En el header:** mientras corre, muestra el punto de color del proyecto, el título de la tarea, el tiempo transcurrido en mono, y pausa y stop. Un click en el título abre la tarea.
- **Al cargar:** el estado se lee de `GET /timer`, así que sobrevive a una recarga y a tener varias pestañas abiertas (se vuelve a leer al volver el foco a la pestaña).
- **Título de la pestaña:** muestra `▶ 00:42 · Tarea`.
- **Más de 10 h corriendo:** el header lo marca en ámbar con el mensaje "¿Te olvidaste el cronómetro?".

**Tarjeta del tablero.**

- Botón play/pausa al pasar el mouse. En celular está siempre visible.
- Si la tarea tiene tiempo registrado, muestra el total en mono, por ejemplo `2:15 h`.
- La tarjeta que tiene el cronómetro corriendo lleva un borde en el color de acento.
- Si la tarea tiene comentarios o imágenes, muestra su cantidad. Para eso, `Task` suma `commentCount` y `attachmentCount`.

**Ficha del proyecto (admin).** Agrega un bloque **Tiempo** con el total del proyecto, el desglose por persona y el de los últimos 30 días, más un link a la sección Tiempo con el filtro del proyecto ya puesto.

**Sección Tiempo `/tiempo` (solo admin, en el menú).**

- Filtros de rango (esta semana, este mes, mes pasado o personalizado), proyecto, cliente y persona, guardados en la URL.
- Total grande, totales agrupados (por proyecto, persona, tarea o día) y la lista de registros.
- En la lista, el admin puede editar y borrar registros.
- Botón "Exportar CSV" que arma el CSV en el front con los registros filtrados.

## Fuera de alcance

- Menciones con `@`, notificaciones y correos por comentarios.
- Actualización en tiempo real: los comentarios nuevos aparecen al reabrir la tarea o con el botón "Actualizar".
- Archivos que no sean imágenes (PDF, documentos).
- Tarifas por hora, facturación y aprobación de horas.
- Que el cliente vea tiempos o comentarios.
- Cronómetro en subtareas o ítems del checklist.

## Tests

**API (contra la base de tests).** Cloudinary se reemplaza por uno de tests (mismo módulo, `fetch` falso), inyectado en la app.

- **Permisos:**
  - Un cliente recibe 403 en todos los endpoints nuevos, incluso en tareas visibles para él.
  - Un member que no es del proyecto recibe 404.
  - El responsable externo puede comentar y usar el cronómetro.
  - En un proyecto archivado no se puede comentar ni hacer play.
- **Comentarios:**
  - Solo el autor edita.
  - El autor o un admin borran.
  - El body vacío o de más de 5000 caracteres da 400.
  - Al borrar un comentario se borran sus imágenes.
- **Eventos:** cambiar el estado por `PATCH` y por `/tasks/order` genera un evento; reordenar dentro de la misma columna no genera ninguno.
- **Imágenes:**
  - Sin variables de entorno, la firma da 503.
  - Una firma de Cloudinary inválida o un `publicId` de otra carpeta dan 400.
  - Formato o tamaño no permitidos dan 400.
  - El límite de 20 imágenes por tarea se respeta.
  - Un `commentId` de otra tarea da 400.
- **Cronómetro:**
  - Play en B con A corriendo cierra A.
  - Hay un solo registro abierto por persona, incluso con dos plays simultáneos.
  - Pausar sin cronómetro corriendo da 409.
  - Desactivar un usuario o archivar un proyecto cierra los cronómetros.
- **Registros a mano:** se rechazan los solapados, los que están en el futuro, los de más de 16 h y los que tienen el final antes del inicio. Un member no edita registros ajenos; un admin sí.
- **Totales:** `trackedSeconds` incluye el registro que corre; el reporte recorta los registros que cruzan los bordes del rango y agrupa bien por proyecto, persona y día.

**Web (Vitest + Testing Library, con la capa `api/` mockeada):**

- Stop pregunta si se completa la tarea y solo hace el `PATCH` si la respuesta es sí.
- El header muestra el cronómetro que devuelve `GET /timer` y lo actualiza al pausar.
- Sin `uploads`, el botón de adjuntar no aparece.
- Pegar una imagen dispara la subida.
- Editar un comentario solo se ofrece al autor; borrar, al autor o a un admin.
- La sección Tiempo no aparece en el menú para un member, y la ruta lo redirige.
- El formato de las duraciones (`0:05 h`, `2:15 h`, `12:00 h`) y el armado del CSV.

## Criterios de aceptación

- [ ] El equipo comenta en una tarea y ve el historial de estados; el cliente no ve nada de eso.
- [ ] Con Cloudinary configurado, se suben imágenes (botón o pegar) a la tarea y a comentarios; sin configurar, el botón no aparece y nada se rompe.
- [ ] Play, pausa y stop funcionan desde la tarjeta, el panel y el header, y sobreviven a una recarga.
- [ ] Nadie puede tener dos cronómetros corriendo.
- [ ] Cada uno corrige sus registros; el admin corrige los de todos.
- [ ] El admin ve el tiempo por tarea, por proyecto, por persona y en `/tiempo`, con filtros y CSV.
- [ ] Lint, typecheck, tests, format y build en verde.

## Decisiones

- **Comentarios solo para el equipo:** lo interno no se filtra al cliente, y los permisos son más simples. Si más adelante el cliente necesita comentar, se agrega como spec aparte.
- **Subida directa y firmada a Cloudinary:** la API no recibe archivos (no consume memoria ni ancho de banda en Railway) y controla quién sube y a qué carpeta. Verificar la firma de la respuesta evita que se registren imágenes ajenas.
- **Stop = pausa + "¿completar?":** en datos, los dos cortan el tramo. La diferencia es de intención y vive en el front. Así no hay un estado "frenado para siempre" que haya que deshacer.
- **Un solo cronómetro por persona, garantizado en la base:** el índice único parcial evita carreras entre pestañas o dispositivos.
- **Las horas las pone el servidor:** un reloj de cliente mal configurado no ensucia los registros.
