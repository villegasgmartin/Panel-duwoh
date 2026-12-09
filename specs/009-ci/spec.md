---
id: 009-ci
autor: martin
estado: in-progress     # draft → approved → in-progress → done · on-hold = en pausa
fecha: 2026-12-09
depende-de: specs/000-fundaciones
pr: "feat(web): usuarios y clientes"   # va junto al PR 7a (spec 008)
---

# CI con GitHub Actions

## Objetivo

Que cada PR y cada push a `main` corran automáticamente lo mismo que pide `AGENTS.md` antes de dar un cambio por terminado: lint, formato, tipos, tests y build. Un PR con algo en rojo no se mergea.

## Alcance

Un workflow, `.github/workflows/ci.yml`, con un solo job en `ubuntu-latest`:

| Paso | Comando |
| --- | --- |
| Instalar | `npm ci` (Node 22, caché de npm) |
| Lint | `npm run lint` |
| Formato | `npm run format:check` |
| Tipos | `npm run typecheck` |
| Tests | `npm test` (shared, API y web) |
| Build | `npm run build` |

- **Postgres para los tests de la API:** un servicio `postgres:16-alpine` descartable, con la base `duwoh_test`. `DATABASE_URL_TEST` apunta ahí; el usuario y la contraseña (`ci`/`ci`) solo existen dentro del job y no son secretos.
- **Sin secretos:** el workflow no usa ningún secreto del repositorio. El build del front recibe un `VITE_API_URL` de mentira (`https://api.example.invalid`), porque solo se valida que el build compile.
- **Permisos mínimos:** `contents: read`.
- **Concurrencia:** un push nuevo al mismo PR cancela la corrida anterior.
- Tiempo máximo: 15 minutos.

## Fuera de alcance

- Deploy (PR 8, Railway y Vercel).
- Cobertura mínima, análisis de dependencias y Dependabot (se pueden sumar después).
- Proteger `main` para exigir la CI en verde: lo configura un admin del repositorio en GitHub (Settings → Branches), no es código.

## Criterios de aceptación

- [ ] Un PR muestra el check "Lint, tipos, tests y build".
- [ ] Si falla cualquier paso, el check queda en rojo.
- [ ] Los tests de la API corren contra el Postgres del job y pasan.
- [ ] El workflow no usa secretos.
