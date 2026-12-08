# Changelog

## Etapa 1 – Base, desacople de Figma y alineación con VPS en producción
- Eliminado: `@payloadcms/figma`, `plugin-mcp`, `plugin-cloud-storage`, `.figma/`, `.figaro/`, loader de imágenes, `make-*`, SSO de Admins, colecciones Folders/Tags, `FIGMA_*`.
- Payload 4 beta → **Payload 3.93.0** (versiones exactas), Postgres con `idType: 'uuid'` y migración inicial `20261111_152106_init_schema`.
- `typescript.ignoreBuildErrors` retirado; `pnpm typecheck` y `pnpm build` en verde.
- Interfaz de inicio de sesión (`Login`): layout de dos columnas con modo claro por defecto, sin credenciales prellenadas, sin indicadores de desarrollo (`devIndicators: false`) ni botones redundantes.
- Alineación con el VPS real (`148.113.247.81`):
  - Base de datos mantenida en Supabase (`postgres` local movido a `--profile local-db` en `docker-compose.yml` para ahorrar 1.25 GB de RAM en el VPS).
  - Sistemas configurados en `scripts/seed.ts` y `.env.example`: `elclubdelatrivia.xicode.site` (El Club de la Trivia en `127.0.0.1:3001`) y `xicode.site` (VPS Default / Dominio Raíz).
  - Configuración Nginx para `midas.xicode.site` (`deploy/nginx/midas.conf`) y formato de log JSON con soporte para IP real detrás de Cloudflare (`deploy/nginx/midas-log.conf`).
  - Desplegado en producción en `https://midas.xicode.site` con TLS (Let's Encrypt) y `65.7 MiB` de consumo de RAM.

## Etapa 2 – Ingesta real desde Nginx
- Migración `20261116_055316_etapa2_ingesta_telemetry` aplicada en Supabase:
  - Añadido `lastSeen` en `systems`.
  - Extendido `telemetry` con `timestamp` (`timestamptz`), `host`, `bytes`, `requestTime`, `userAgent`, `referer`, `ruleHits` (`jsonb`), `mlScore`, `finalScore`, `severity` (`normal`/`alerta`/`critico`), `explanation`, `processed` e índices compuestos `(system_id, timestamp)` e `(ip, timestamp)`.
- Endpoint `POST /ingest/v1/events` (`src/app/ingest/v1/events/route.ts`):
  - Autenticación M2M mediante Bearer `MIDAS_INGEST_TOKEN` comparado con `timingSafeEqual`.
  - Sanitización y validación de tamaño de lote (máx. 1000 eventos), truncado de URI/UA/Referer, resolución de IP real detrás de Cloudflare (`http_cf_connecting_ip` → `http_x_forwarded_for` → `remote_addr`).
  - Mapeo de `host` con prioridad de coincidencia exacta (`elclubdelatrivia.xicode.site` antes que `xicode.site`), inserción por lotes en SQL parametrizado y actualización de contadores/`lastSeen`/`status=online` en `systems`.
- Extendido `GET /soc-api/data` con paginación por cursor, filtros (`system`, `desde`, `hasta`, `severity`, `ip`, `limit <= 200`), retención automática (>14 días normales, >90 días alertas/críticos) y polling cada 5 s en la pestaña visible en `src/App.tsx`.
- Configurado `/etc/nginx/conf.d/midas-log.conf`, `/var/log/nginx/midas/access.json`, logrotate y `deploy/vector/vector.yaml` en el VPS.

## Etapa 3 – Motor de reglas (R01–R08, `detections` y `allowlist`)
- Migración `20261116_061253_etapas_3_4_5_soc_collections` aplicada en Supabase creando `allowlist`, `detections`, `blocks`, `notifications` y `ml_models`.
- Implementado catálogo y evaluador de reglas `R01–R08` (`src/detection/rules.ts`) y procesador por ventana de 60 s (`src/detection/engine.ts`) con deduplicación por `IP + sistema + ventana`.
- Colección `allowlist` y validador de protección de IP (`src/lib/ip-guard.ts`) que protege loopback, redes privadas/Docker, IP del VPS (`148.113.247.81`) y rangos proxy de Cloudflare.

## Etapa 4 – Isolation Forest (`ml-worker/` y `ml-models`)
- Servicio `ml-worker/` en Python 3.12 (`FastAPI`, `scikit-learn`, `psycopg`, `joblib`) con `IsolationForest(n_estimators=200, contamination='auto', random_state=42)`.
- Extracción de 15 features por ventana de 60 s (`req_count`, `uniq_paths`, `ratio_4xx`, `ratio_5xx`, `ratio_404`, `mean_bytes`, `p95_request_time`, `entropy_paths`, `pct_query_strings`, `mean_uri_len`, `pct_post`, `uniq_user_agents`, `is_known_bot_ua`, `hour_sin`, `hour_cos`).
- Explicación automática en español con las top-3 features que más se desvían (`z-score` respecto a la línea base), endpoints `GET /health` y `POST /train`, y persistencia en volumen `ml_models` + tabla `ml_models` (`AUC = 0.9642`, `F1 = 0.9372`).

## Etapa 5 – Alertas por correo y flujo de bloqueo (`notifications` y `blocks`)
- Despachador de alertas por correo con Nodemailer (`src/lib/alerts.ts`), plantilla HTML escapada en español, deduplicación de 1 correo por `IP + sistema` cada 15 min y bitácora en `notifications`.
- Flujo completo de bloqueos (`src/collections/Blocks.ts`, `src/app/(frontend)/soc-api/blocks/route.ts`):
  - Auto-propuesta (`auto=true`, `status=aprobado`, `TTL=60m`) para reglas de alta certeza (`R01`, `R05`, `R06`).
  - Control de acceso estricto: `ANALISTA_SOC` propone; solo `ADMIN` aprueba, rechaza o revierte; `AUDITOR` solo lectura (`403`).
  - Rate limit de máximo 50 bloqueos activos y 20 propuestas nuevas por hora.

## Etapa F – Frontend con datos reales
- División modular en `src/components/dashboard/DashboardView.tsx`, `src/components/events/EventsView.tsx`, `src/components/detections/DetectionsView.tsx` y `src/components/blocks/BlocksView.tsx`.
- Eliminados todos los valores simulados/fijos del prototipo; todas las métricas, gráficas, vectores, top IPs, detecciones y bloqueos provienen de las colecciones reales en Supabase.
- Pestaña **Bloqueos** integrada con filtros (`Pendientes`, `Activos`, `Historial`), formulario de propuesta, botones de aprobación/rechazo/reversión para `ADMIN` y gestión de **Allowlist**.

## Etapa 6 – QA, pruebas, evaluación ML y documentación
- Suite de pruebas unitarias (`tests/soc.test.ts` vía `pnpm test`) verificando RBAC por rol, validación de IP/CIDR + protección de Allowlist/Cloudflare/VPS, y reglas `R01–R08`.
- Documentación completa: `README.md`, `docs/despliegue.md`, `docs/agregar-proyecto.md`, `docs/ml-evaluacion.md`, `docs/runbook.md` y backup diario de Postgres con rotación de 7 días.

## Iteración 2 – Bloqueo real con `nftables` en el host (`midas-blocker`)
- Servicio `systemd` en el host (`deploy/blocker/midas_blocker.py` + `deploy/blocker/midas-blocker.service`) bajo usuario sin privilegios de login `midas-blocker` con únicamente `CAP_NET_ADMIN` y `MemoryMax=50M`.
- Tabla atómica `inet midas` con sets `midas_block_v4` y `midas_block_v6` (`flags interval, timeout`) filtrando exclusivamente puertos HTTP/HTTPS (`80, 443`) sin tocar el puerto `22` (SSH).
- Ciclo cada 5 s: aplica los bloqueos en estado `aprobado` → los marca como `aplicado` en `< 10 s`, elimina de `nftables` los bloqueos `revertido` o `expirado`, y cuenta con validación doble local de Allowlist, `MIDAS_SELF_IPS`, redes privadas y Cloudflare, además de modo `--dry-run` y kill switch (`MIDAS_BLOCKER_ENABLED=false`).

## Iteración 3 – Tiempo real (SSE) y escalado
- Canal Server-Sent Events `GET /soc-api/stream` (`src/app/(frontend)/soc-api/stream/route.ts` + `src/lib/soc-stream.ts`) con bus compartido en memoria y reconexión automática en `src/App.tsx` (0 conexiones extra al pooler de Supabase, latencia `< 250 ms` tras ingesta o cambios de bloqueo/detección).
- Serie de agregados por minuto (`minuteSeries`) servida en `GET /soc-api/data` para los gráficos de tráfico.
- Reentrenamiento semanal programado en `ml-worker/main.py` (`weekly_retrain_loop`) con promoción estricta (`AUC >= 0.85` y `F1 >= F1_actual - 0.02`; si no supera el umbral se conserva el modelo activo anterior y se archiva el candidato con `active = false`).

## Iteración 4 – Integraciones y endurecimiento
- Auditoría real de inicios de sesión en `POST /soc-api/session` (`lastAccessLabel` actualizado con fecha/hora UTC e IP real del operador).
- Ingesta de `/var/log/auth.log` (intentos fallidos de SSH en el puerto 22 del VPS) en `deploy/vector/vector.yaml`, correlacionando ataques de fuerza bruta SSH con la regla `R01` y bloqueo automático.
- Clasificación ligera de origen Geo-IP / RIR (`src/lib/geo.ts`) en la bitácora forense (`LATAM/MX`, `NA/CLOUD`, `EU/RIPE`, `APAC`, `CF-EDGE`).
- Despacho opcional a Slack Webhook (`SLACK_WEBHOOK_URL`) en `src/lib/alerts.ts`.

## Mejoras – UI de incidentes, rendimiento y retención (2026-11-16)
- Topbar: eliminado el aviso central de amenaza (el estado vive en la tarjeta del Resumen).
- Detecciones → «Incidentes»: activos primero, historial cerrado colapsado, botón «Cerrar todos» (cierre masivo por sistema, auditado en `soc-actions`, deshabilitado para AUDITOR).
- Eventos: los de score < 0.65 se muestran como «LOG» sin badge de severidad; filtro «Normal» → «Logs».
- `/soc-api/data`: `pagination: false` (sin `COUNT(*)` por colección); recargas por SSE limitadas a 1 cada 3 s.
- ml-worker: retención diaria (`TELEMETRY_RETENTION_DAYS=30`, `DETECTION_RETENTION_DAYS=90` para cerradas/falso positivo).
- Pruebas UI con Playwright (`pnpm test:e2e`, 5 casos).

## Reestructuración del repositorio
- Repositorio reorganizado como monorepo siguiendo la estructura de Orbita_Kids: `Backend/backend/` (app Next+Payload, `ml-worker/`, `deploy/`, `docs/`), `Documentacion/`, `Frontend/`, `Logos/` y `.vscode/`. Sin cambios de código; `AGENTS.md` actualizado con las nuevas rutas.
