# Changelog

## Etapa 1 – Base y desacople de Figma
- Eliminado: `@payloadcms/figma`, `plugin-mcp`, `plugin-cloud-storage`, `.figma/`, `.figaro/`, loader de imágenes, `make-*`, SSO de Admins, colecciones Folders/Tags, `FIGMA_*`.
- Payload 4 beta → **Payload 3.93.0** (versiones exactas), Postgres con `idType: 'uuid'`.
- `typescript.ignoreBuildErrors` retirado; `pnpm typecheck` en verde.
- Añadidos: Dockerfile, docker-compose (límites de RAM), config Nginx, `.env.example`, seed.
- Pendiente: generar migración inicial (`pnpm migrate:create`) en una máquina con Postgres y validar `docker compose up` en el VPS.
