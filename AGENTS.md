# MIDAS SIEM

SIEM ligero para los proyectos alojados en el VPS: ingesta de logs de Nginx, detección (reglas + Isolation Forest), alertas por correo y bloqueo de IPs con aprobación.
Plan completo y criterios por etapa: `Backend/backend/docs/plan.md`.

El código de la app vive en `Backend/backend/`; ejecutar todos los comandos (pnpm, docker compose) desde ahí. Entregables académicos en `Documentacion/` y `Frontend/`, logos en `Logos/`.

## Stack
Next.js 16 + **Payload 3.93.0** (Postgres, ids `uuid`) + Tailwind 4, gestor **pnpm** (nunca npm/yarn). Node 22. Servicio ML en Python (`ml-worker/`). Despliegue con Docker Compose detrás de Nginx del host. **Ya no depende de Figma Make.**

## Comandos
- `pnpm dev` · `pnpm typecheck` · `pnpm build` · `pnpm seed`
- `pnpm generate:types` tras cambiar colecciones; `pnpm generate:importmap` solo si el import map falla.
- Cambios de esquema: **solo con migraciones** (`pnpm migrate:create`). Nunca editar `src/payload-types.ts` a mano.

## Reglas
1. No editar `Backend/backend/src/app/(payload)/` a mano.
2. Secretos solo en `.env` (no versionado); mantener `.env.example`. Nada sensible en `NEXT_PUBLIC_*`.
3. API de usuario: `overrideAccess: false` + `user`. `overrideAccess: true` solo en ingesta y workers, documentado.
4. Los logs son **no confiables**: limitar tamaños, escapar al renderizar, nunca `dangerouslySetInnerHTML`.
5. La web nunca ejecuta comandos del sistema. El bloqueo real lo hace un agente en el host (Iteración 2).
6. Presupuesto de RAM total ≤ 5 GB (`mem_limit` en compose). Compilar la imagen fuera del VPS.
7. UI en español, conservar la estética actual. IDs son `string` (uuid).
8. Roles: `ADMIN`, `ANALISTA_SOC`, `AUDITOR` (`Backend/backend/src/access/soc.ts`). Ataques de prueba solo contra servicios propios.
9. Cada etapa termina con typecheck + build OK, criterio de aceptación demostrado y nota en `Backend/backend/docs/CHANGELOG.md`.
