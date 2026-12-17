# Panel Duwoh

Panel interno de Duwoh Developers: clientes, proyectos y tareas, con usuarios, roles y permisos por proyecto.

- Front: `panel.duwohdevelopers.com` (Vercel)
- API: `api.duwohdevelopers.com` (Railway + Postgres)

## Arranque rápido

```bash
cp .env.example .env   # completar valores
npm install
npm run dev
```

Más detalle en [CONTRIBUTING.md](CONTRIBUTING.md). Stack, comandos y reglas en [AGENTS.md](AGENTS.md).

## Documentación

- Specs: [`specs/`](specs/) — fase actual: [000 — Fundaciones](specs/000-fundaciones/spec.md)
- Decisiones de arquitectura: [`docs/adr/`](docs/adr/)
- Deploy (Railway + Vercel): [`docs/deploy.md`](docs/deploy.md)
- Guía de testing, capa por capa con ejercicios: [`docs/guia-testing.md`](docs/guia-testing.md)
