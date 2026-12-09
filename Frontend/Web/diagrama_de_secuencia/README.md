# Diagramas de secuencia (web) — MIDAS SIEM

Secuencias principales del sistema alineadas con la implementación real en `Backend/backend/`:

1. **Login y sesión en tiempo real** (`01-login-sesion`): autenticación JWT en `POST /soc-api/session`, auditoría de `lastAccessLabel` y suscripción SSE en `GET /soc-api/stream`.
2. **Ingesta de eventos** (`02-ingesta-eventos`): Nginx → Vector → `POST /ingest/v1/events` con `MIDAS_INGEST_TOKEN`, resolución de IP detrás de Cloudflare y actualización de `systems`.
3. **Detección híbrida** (`03-deteccion-hibrida`): motor de reglas `R01–R08` (`engine.ts`) + `ml-worker` (`IsolationForest` de 15 features) + alertas SMTP/Slack (`alerts.ts`).
4. **Aprobación y bloqueo real** (`04-aprobacion-bloqueo`): flujo `ANALISTA_SOC` (propone) → `ADMIN` (aprueba) → `midas-blocker` (`systemd`) → `nftables` (puertos 80/443).

## Archivos incluidos

- Fuentes Mermaid en [`mermaid/`](./mermaid/)
- Exportaciones vectoriales en [`svg/`](./svg/)
- Exportaciones de imagen en [`png/`](./png/)
