# Diagrama de roles de usuario — MIDAS SIEM

![Diagrama de roles y permisos de MIDAS SIEM](./diagramaRoles.png)

## Actores y control de acceso (`Backend/backend/src/access/soc.ts`)

MIDAS separa los **operadores del SOC** (colección `users`, autenticados con JWT en el panel web) de los **administradores del CMS** (colección `admins` en `/admin`) y los **servicios automatizados**. Todas las rutas de usuario en `/soc-api/*` operan con `overrideAccess: false` y el usuario autenticado.

| Rol / Actor | Colección / Auth | Capacidades principales |
|---|---|---|
| `ADMIN` | `users` (`administrator`) | Control total operativo: aprueba/rechaza/revierte bloqueos, gestiona `allowlist`, administra operadores y modelos ML. |
| `ANALISTA_SOC` | `users` (`writer`) | Monitoreo, triaje de detecciones, cierre de incidentes, propuesta de bloqueos (`status: 'propuesto'`) y registro en `soc-actions`. |
| `AUDITOR` | `users` (`operator`) | Solo lectura en todas las vistas y colecciones SOC; cualquier intento de mutación devuelve `403`. |
| `admins` (CMS) | `admins` (`cms`) | Superusuario del panel `/admin` de Payload. |
| Vector (Ingesta) | Bearer `MIDAS_INGEST_TOKEN` | Ingesta de lotes vía `POST /ingest/v1/events` (`overrideAccess: true` documentado). |
| `ml-worker` | Postgres + `/train` | Inferencia Isolation Forest, entrenamiento semanal y retención diaria. |
| `midas-blocker` | Postgres + `CAP_NET_ADMIN` | Aplicación de bloqueos `aprobado` en `nftables` (puertos 80/443). |

## Archivos fuente

- [diagramaRoles.html](./diagramaRoles.html) — Diagrama visual interactivo y matriz RBAC
- [roles.json](./roles.json) — Definición estructurada de roles, capacidades y permisos
