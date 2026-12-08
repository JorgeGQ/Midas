# MIDAS – Plan técnico por etapas

> SIEM/SOC ligero para los proyectos alojados en tu VPS. Detecta amenazas en los logs de Nginx con reglas e Isolation Forest, alerta por correo y gestiona bloqueos de firewall con aprobación.

---

## 1. Diagnóstico del proyecto generado por Figma

| Área | Estado actual | Acción |
|---|---|---|
| UI (`src/App.tsx` 1258 líneas, `components/SocManagement.tsx`) | Completa, en español | **Conservar**, dividir en componentes |
| Colecciones `systems`, `telemetry`, `soc-actions`, `users`, `admins` | Bien planteadas | **Conservar** y ajustar |
| Roles (`src/access/soc.ts`): ADMIN / ANALISTA_SOC / AUDITOR | Correctos | **Conservar** |
| Auth de app (`src/lib/app-auth.ts`, cookie `app-session`) | Funciona sobre Payload | **Conservar**, quitar referencias a `FIGMA_*` |
| Rutas `src/app/(frontend)/soc-api/*` | Validación y `overrideAccess:false` correctos | **Conservar** y extender |
| `buildFigmaConfig`, `@payloadcms/figma`, `plugin-mcp`, `.figma/`, `figma-image-loader.ts`, `FIGMA_*` en `next.config.ts` | Atado a Figma Cloud (BD, auth, storage, deploy) | **Eliminar** |
| `Admins` (SSO de Figma) | No funcionará fuera de Figma | Pasar a auth por contraseña de Payload |
| Payload 4.0 beta, Next 16.4, TS 6 | Inestable | **Bajar a Payload 3.x estable** y fijar versiones |
| Ingesta de eventos | **No existe** | Construir (Etapa 2) |
| Motor de detección / Isolation Forest | **No existe** (score manual) | Construir (Etapas 3-4) |
| Alertas email/Slack | Solo toggles | Correo en la Etapa 5 |
| Bloqueo | Solo una nota en `soc-actions` | Flujo en la Etapa 5, nftables en la Iteración 2 |
| `telemetry.time` es `text`, límite de 100 registros | No escala | Cambiar a `date`, añadir índices y paginación |

**Veredicto:** viable. Se reutiliza ~70 % de la interfaz y el modelo. Falta construir el ~30 % crítico: ingesta, detección, alertas, bloqueo y despliegue.

---

## 2. Decisiones confirmadas (Verificadas en el VPS `148.113.247.81`)

| Tema | Decisión |
|---|---|
| Servidor | VPS de 7.6 GiB RAM (~5.2 GiB libres) y 60 GB de disco libre (`148.113.247.81`). **MIDAS ≤ 5 GB**, con límites de memoria por contenedor |
| Proxy / apps | **Nginx en el host**, proyectos en Docker: **El Club de la Trivia** (`elclubdelatrivia.xicode.site` → `127.0.0.1:3001`) y vhost raíz/default (`xicode.site` / IP directa) |
| Subdominio MIDAS | `midas.xicode.site` → `127.0.0.1:3000` en Nginx del host con TLS (Certbot) |
| Base de datos | **Supabase PostgreSQL** (`DATABASE_URI` en `.env`), ahorrando 1.25 GB de RAM en el VPS (contenedor Postgres local opcional bajo `--profile local-db`) |
| Fuente de logs | Access logs de Nginx del host en JSON (`/var/log/nginx/midas/access.json`), incluyendo `http_cf_connecting_ip` para resolver IPs reales detrás de Cloudflare, leídos por **Vector** |
| Framework | **Payload 3.93.0** + `@payloadcms/db-postgres` + Next 16 |
| Detección | **Híbrida**: reglas deterministas + Isolation Forest, cada alerta explica su causa |
| Bloqueo | **Real (nftables)**, semi-automático: ADMIN aprueba; auto-bloqueo solo con reglas de alta certeza y TTL ≤ 1 h. Rangos de Cloudflare e IP del VPS protegidos en allowlist |
| Alertas v1 | Panel + correo vía **SMTP externo** (Brevo/Gmail app password). Slack más adelante |
| Usuarios | Single-tenant |
| Plazo | **MVP en 1 semana**, luego iteraciones |

---

## 3. Arquitectura objetivo

```mermaid
flowchart LR
  subgraph Host["VPS host"]
    NG["Nginx host - logs JSON por vhost"]
    BA["midas-blocker systemd - Iteracion 2"]
    NFT["nftables set midas_block"]
  end
  subgraph Docker["docker compose midas  - max 5 GB"]
    VE["Vector"]
    APP["Next + Payload 3 - UI, API, ingesta"]
    PG[("PostgreSQL 16")]
    ML["ml-worker FastAPI + scikit-learn"]
  end
  APPS["Proyectos en Docker"] --> NG
  NG -->|"/var/log/nginx/*.json ro"| VE
  VE -->|"POST /ingest/v1/events token de servicio"| APP
  APP --> PG
  ML -->|"lee ventanas, escribe scores y alertas"| PG
  APP -->|"SMTP"| MAIL["Correo"]
  BA -->|"rol BD minimo"| PG
  BA --> NFT
```

### Presupuesto de RAM (`mem_limit` en Compose)

| Servicio | Límite |
|---|---|
| PostgreSQL (`shared_buffers=512MB`, `work_mem=8MB`, `max_connections=30`) | 1.25 GB |
| Next + Payload (`NODE_OPTIONS=--max-old-space-size=768`) | 1.0 GB |
| ml-worker (1 proceso uvicorn) | 0.9 GB |
| Vector | 0.15 GB |
| midas-blocker (host) | 0.05 GB |
| Margen | ~1.65 GB |
| **Total** | **≈ 5 GB** |

**Reglas de arquitectura**
- Sin Redis. La cola y los jobs van en Postgres (`FOR UPDATE SKIP LOCKED` o `pg-boss`).
- El `next build` se hace **fuera del VPS** (CI o local) y se publica una imagen. Compilar en el VPS puede superar la RAM.
- Puertos solo en `127.0.0.1`. Nginx del host publica MIDAS en un subdominio (p. ej. `siem.tudominio.com`) con TLS de certbot.
- La web **nunca** ejecuta comandos del sistema.

---

## 4. Reglas obligatorias para todos los agentes

1. **`AGENTS.md`/`CLAUDE.md` actuales son de Figma Make y quedan obsoletos tras la Etapa 1.** El agente de la Etapa 1 los reemplaza por reglas del nuevo stack, usando este plan como base.
2. No editar `src/app/(payload)/` a mano: se regenera con Payload.
3. Secretos solo en `.env` (no versionado). Mantener `.env.example`. Nunca usar `NEXT_PUBLIC_*` para secretos.
4. En las API de usuario: `overrideAccess:false` + `user`. `overrideAccess:true` solo en la ruta de ingesta y en el worker, documentado.
5. Todo log se trata como **no confiable**: limitar tamaños, escapar al renderizar, sin `dangerouslySetInnerHTML`.
6. Cambios de esquema **solo con migraciones** de Payload (`payload migrate:create`).
7. Español en la UI. Conservar la estética actual.
8. Cada etapa termina con: typecheck + build OK, criterio de aceptación demostrado y nota en `docs/CHANGELOG.md`.
9. No empezar una etapa si la anterior no cumple su criterio (salvo las marcadas como paralelizables).

---

## 5. MVP – 1 semana

```mermaid
flowchart LR
  E1["E1 Base y desacople - D1-2"] --> E2["E2 Ingesta Nginx - D2-3"]
  E2 --> E3["E3 Reglas - D3-4"]
  E2 --> E4["E4 Isolation Forest - D4-5"]
  E3 --> E5["E5 Alertas y bloqueo - D5-6"]
  E4 --> E5
  E1 --> EF["E-F Frontend datos reales - D2-6 en paralelo"]
  E5 --> E6["E6 QA, demo y docs - D7"]
  EF --> E6
```

---

### Etapa 1 – Base y desacople de Figma (Día 1-2)
**Agente:** Infra/DevOps

**Tareas**
1. Bajar dependencias a **Payload 3.x estable** (`payload`, `@payloadcms/next`, `@payloadcms/ui`, `@payloadcms/richtext-lexical`, `@payloadcms/translations`, `@payloadcms/db-postgres`) y a Next/React compatibles. Versiones exactas, sin `^` ni `beta`. Node 22 LTS en `.mise.toml`.
2. Quitar `@payloadcms/figma`, `@payloadcms/plugin-mcp`, `@payloadcms/plugin-cloud-storage`, `.figma/`, `.figaro/`, `src/app/(frontend)/.figma/`, `figma-image-loader.ts`, `src/lib/make-*` y las referencias `FIGMA_*` (en `next.config.ts`, `app-auth.ts` y `soc-api.ts` usar `PUBLIC_URL`).
3. `src/payload.config.ts` con `buildConfig` + `postgresAdapter({ pool: { connectionString: DATABASE_URI, max: 10 } })`, `secret: PAYLOAD_SECRET`, `lexicalEditor()`, `upload` local en un volumen.
4. `Admins`: `auth: true` estándar (email/contraseña) + script de primer admin.
5. Quitar `typescript.ignoreBuildErrors` y arreglar los errores de tipos.
6. Generar la migración inicial.
7. `Dockerfile` multi-stage (`output: 'standalone'`, usuario no root) y `docker-compose.yml` con `app`, `postgres`, `vector`, `ml-worker` (placeholder), `mem_limit`, healthchecks, red `midas_net`, volúmenes y puertos en `127.0.0.1`.
8. Bloque `server {}` de Nginx de ejemplo para el subdominio + certbot, en `deploy/nginx/midas.conf`.
9. Seed: 1 admin CMS, 3 usuarios (uno por rol), un `system` por cada vhost real del VPS.
10. Nuevo `AGENTS.md` con las reglas del stack.

**Entregables:** repo sin Figma, `.env.example`, `docker-compose.yml`, `deploy/`, `AGENTS.md` nuevo.
**Aceptación:** `pnpm build` OK sin ignorar errores. `docker compose up` en el VPS. `/admin` y el login del panel funcionan con cada rol. `docker stats` < 2.5 GB en reposo. El otro proyecto del VPS no se ve afectado.

---

### Etapa 2 – Ingesta real desde Nginx (Día 2-3)
**Agentes:** Infra (Nginx/Vector) + Backend (endpoint/esquema)

**Tareas Infra**
1. `log_format midas_json escape=json` en `/etc/nginx/conf.d/midas-log.conf` con: `time_iso8601`, `remote_addr`, `http_cf_connecting_ip`, `http_x_forwarded_for`, `host`, `request_method`, `request_uri`, `status`, `body_bytes_sent`, `request_time`, `upstream_response_time`, `http_user_agent`, `http_referer`, `request_length`, `server_name`.
2. Añadir `access_log /var/log/nginx/midas/access.json midas_json;` en `/etc/nginx/sites-available/elclubdelatrivia.xicode.site` y en `/etc/nginx/sites-available/default` **sin quitar** los logs actuales. `nginx -t` antes de recargar. Logrotate.
3. `deploy/vector/vector.yaml`: source `file` (montado `:ro`), parseo JSON, resolución de IP real (`http_cf_connecting_ip` → primer IP de `http_x_forwarded_for` → `remote_addr`), descarte de healthchecks propios, lotes (≤500 eventos o 2 s), sink `http` a `http://app:3000/ingest/v1/events` con `Authorization: Bearer ${MIDAS_INGEST_TOKEN}`, buffer en disco limitado.

**Tareas Backend (migración)**
1. `telemetry`:
   - Cambios: `time` → `date` (nombre `timestamp`); `eventNumber` → autoincremental o eliminar.
   - Campos nuevos: `host`, `userAgent`, `bytes`, `requestTime`, `referer`, `ruleHits` (json), `mlScore`, `finalScore`, `severity` (`normal`/`alerta`/`critico`), `explanation`.
   - Índices: `(system, timestamp)`, `(ip, timestamp)` y `severity`.
2. `src/app/ingest/v1/events/route.ts`:
   - Token de servicio comparado con `timingSafeEqual`.
   - Validación Zod con límites (URI ≤ 2048, UA ≤ 512) y máx. 1000 eventos por lote.
   - Mapeo `host` → `systems.host` (`elclubdelatrivia.xicode.site`, y fallback a `xicode.site` para tráfico directo por IP `148.113.247.81` o dominio raíz). Si no coincide y no hay sistema fallback, se descarta y se cuenta.
   - Inserción por lotes (`payload.db.drizzle` o SQL parametrizado; no `payload.create` uno a uno).
   - Actualiza `systems.status=online`, `lastSeen` y contadores.
   - Responde `202`. Solo accesible desde la red Docker; Nginx bloquea `/ingest` desde fuera.
3. `/soc-api/data`: paginación por cursor, filtros (`system`, `desde`, `hasta`, `severity`, `ip`) y límite máximo de 200.
4. Retención: job diario que borra eventos `normal` > 14 días y `alerta`/`critico` > 90 días.

**Aceptación:** al visitar cualquier sitio del VPS, el evento aparece en el panel en < 10 s. Prueba sostenida de 100 ev/s sin superar los límites de RAM. Ingesta sin token → `401`. `/ingest` desde Internet → `403/404`.

---

### Etapa 3 – Motor de reglas (Día 3-4)
**Agente:** Backend/Detección

**Tareas**
1. Módulo `src/detection/rules/` (o dentro de `ml-worker`, decidirlo en la Etapa 1; **recomendado: en `ml-worker`, Python**, para tener un solo motor). Reglas iniciales, con umbrales configurables por sistema:

   | ID | Regla | Certeza |
   |---|---|---|
   | R01 | Fuerza bruta: ≥ 10 respuestas 401/403 de la misma IP en 60 s en rutas de login | **Alta** (auto-bloqueo) |
   | R02 | Escaneo: ≥ 30 respuestas 404 distintas de la misma IP en 60 s | Alta |
   | R03 | Firmas SQLi en URI/query (`union select`, `' or 1=1`, `sleep(`…) | Media |
   | R04 | XSS (`<script`, `onerror=`, `javascript:`) | Media |
   | R05 | Path traversal / archivos sensibles (`../`, `/.env`, `/.git`, `wp-config`, `/etc/passwd`) | Alta |
   | R06 | UA de escáner (sqlmap, nikto, nuclei, ffuf, gobuster, masscan, zgrab) | Alta |
   | R07 | Ráfaga: > N req/s de una IP (N por sistema) | Media |
   | R08 | Picos de 5xx en un sistema (posible caída o DoS) | Info (alerta, sin bloqueo) |

2. Colección nueva `detections`: `system`, `ip`, `windowStart`, `windowEnd`, `source` (`rule`/`ml`/`both`), `ruleIds`, `mlScore`, `finalScore`, `severity`, `explanation` (texto legible), `eventCount`, `status` (`abierta`/`reconocida`/`falso_positivo`/`cerrada`). `soc-actions.event` pasa a apuntar a `detections`.
3. Loop cada 10 s: procesa los eventos nuevos (`processed=false` + `SKIP LOCKED`), escribe `ruleHits` en `telemetry` y crea o actualiza `detections`, deduplicando por IP+sistema+ventana.
4. Allowlist global (colección `allowlist`: IP/CIDR + motivo). Las IPs en la lista se evalúan pero nunca se proponen para bloqueo.

**Aceptación:** con `nikto`/`ffuf`/`hydra` **contra tus propios sitios** se generan las detecciones R01, R02, R05 y R06 con su explicación. El tráfico normal de navegación no genera detecciones altas.

---

### Etapa 4 – Isolation Forest (Día 4-5)
**Agente:** ML

**Tareas**
1. `ml-worker/` (Python 3.12, FastAPI, scikit-learn, pandas, psycopg). Imagen slim, < 900 MB de RAM.
2. Features por ventana de 60 s, por **IP + sistema**:
   - Volumen: `req_count`, `uniq_paths`, `ratio_4xx`, `ratio_5xx`, `ratio_404`.
   - Bytes y tiempo: `mean_bytes`, `p95_request_time`.
   - Contenido: `entropy_paths`, `pct_query_strings`, `mean_uri_len`, `pct_post`, `uniq_user_agents`.
   - Señales: `is_known_bot_ua`, `hour_sin`/`hour_cos`.
3. Entrenamiento:
   - Datos: ventanas de tráfico real **sin** detecciones de reglas altas (línea base). Si hay < 3 días de datos, complementar con tráfico sintético normal y documentarlo.
   - Modelo: un `IsolationForest` global con `system` como feature one-hot (si hay pocos sistemas) o uno por sistema si hay datos suficientes.
   - Parámetros: `n_estimators=200`, `contamination='auto'`, `random_state` fijo.
   - Normalización del score a 0-1: `1 - percentil` del `score_samples`.
   - Artefacto `joblib` versionado en un volumen. Colección `ml-models` con versión, fecha, n.º de muestras y métricas.
4. Evaluación: conjunto etiquetado = línea base + ataques simulados de la Etapa 3. Reportar precision, recall, F1 y tasa de falsos positivos en `docs/ml-evaluacion.md`.
5. Scoring cada 60 s y explicación con las top-3 features que más se desvían (z-score respecto a la línea base).
6. Combinación: `finalScore = max(regla_alta → 0.95, regla_media → 0.7, mlScore)`. Severidad según `systems.threshold`.
7. Endpoint interno `POST /train` (solo ADMIN, vía app) y `GET /health`.

**Aceptación:** el modelo entrena en < 2 min y < 900 MB. Las métricas están documentadas. Las ventanas de ataque simulado obtienen un score mayor que el tráfico normal (AUC ≥ 0.85 sobre el set de prueba). Cada detección de ML tiene una explicación legible.

---

### Etapa 5 – Alertas por correo y flujo de bloqueo (Día 5-6)
**Agente:** Backend

**Tareas Alertas**
1. Nodemailer con SMTP externo (`SMTP_HOST/PORT/USER/PASS/FROM` en `.env`).
2. Al crear o escalar una `detection` con severidad ≥ umbral → correo a los usuarios `active` con `emailAlerts=true`. Deduplicación: 1 correo por IP+sistema cada 15 min, más un resumen si hay más.
3. Plantilla en español: sistema, IP, causa, score, enlace al panel. Sin datos crudos sin escapar.
4. Colección `notifications` (log de envíos y errores).

**Tareas Bloqueo (lógica y UI; la aplicación real va en la Iteración 2)**
1. Colección `blocks`:
   - Campos: `ip` (IPv4/IPv6/CIDR validado; prefijo mínimo /24 en v4 y /64 en v6), `system` (opcional), `detection`, `reason`, `ttlMinutes` (por defecto 60, máximo 1440), `expiresAt`.
   - `status`: `propuesto` → `aprobado` → `aplicado` → `expirado`/`revertido`/`rechazado`/`error`.
   - Trazabilidad: `requestedBy`, `approvedBy`, `appliedAt`, `auto` (bool).
2. Access:
   - ANALISTA_SOC puede proponer.
   - Solo ADMIN aprueba, rechaza o revierte.
   - AUDITOR solo lee.
   - Campos de estado protegidos con field-level access.
3. Hook de colección: rechaza IPs que coincidan con la allowlist, privadas/loopback/Docker o la IP del propio VPS (`MIDAS_SELF_IPS`). Todo cambio genera un registro en `soc-actions`.
4. Auto-propuesta: R01/R05/R06 crean un `block` con `auto=true`, `status=aprobado` y TTL de 60 min. El resto, `propuesto`.
5. UI:
   - Pestaña "Bloqueos" con pendientes, activos e historial, y botones aprobar/rechazar/revertir.
   - Desde una detección: "Proponer bloqueo".
   - Rate limit: máx. 50 bloqueos activos y 20 nuevos por hora (configurable).

**Aceptación:** un ataque R01 simulado produce detección + correo en < 60 s + bloqueo `aprobado` visible. Una IP de la allowlist no se puede bloquear (error claro en la UI). Un AUDITOR no puede aprobar (403).

---

### Etapa F – Frontend con datos reales (Día 2-6, en paralelo)
**Agente:** Frontend

**Tareas**
1. Dividir `src/App.tsx` en `components/dashboard/*`, `components/events/*`, `components/detections/*` y `components/blocks/*`. Conservar estilos (`midas.css`).
2. Quitar cualquier dato fijo o simulado. Estados de carga, vacío y error en cada vista.
3. Vistas:
   - **Resumen**: eventos/min, detecciones abiertas y top IPs.
   - **Eventos**: tabla paginada con filtros.
   - **Detecciones**: explicación, eventos relacionados y acciones (reconocer, falso positivo, cerrar, proponer bloqueo).
   - **Bloqueos**.
   - **Sistemas**: estado online/sin datos, `lastSeen` y umbral.
   - **Usuarios**.
4. Polling cada 5 s solo en la pestaña visible (SSE en la Iteración 3).
5. Las acciones muestran los errores estructurados que devuelve el backend.
6. Ocultar controles según el rol, sin depender de ello para la seguridad.

**Aceptación:** todas las vistas funcionan con datos reales de la Etapa 2+. Sin errores en consola. Usable en 1366×768.

---

### Etapa 6 – QA, demo y documentación (Día 7)
**Agentes:** QA/Seguridad + Documentación

**Tareas**
1. Tests:
   - Unitarios de access por rol (`systems`, `blocks`, `detections`, `users`), validación de IP/allowlist y reglas R01-R08 con fixtures.
   - Un E2E (Playwright): login → ver detección → proponer → aprobar bloqueo.
2. Revisión de seguridad:
   - XSS con logs maliciosos (UA/URI con `<script>`).
   - CSRF/origen en `soc-api`.
   - Rate limit en login.
   - `/ingest` y el puerto de Postgres inaccesibles desde fuera (`nmap` externo).
3. Carga: 100 ev/s durante 10 min → registrar RAM/CPU con `docker stats`.
4. Docs:
   - `README.md`: qué es, arquitectura, cómo correr.
   - `docs/despliegue.md`: VPS, Nginx, certbot, backups.
   - `docs/agregar-proyecto.md`: cómo añadir un vhost al monitoreo.
   - `docs/ml-evaluacion.md`.
   - `docs/runbook.md`: qué hacer ante una alerta, cómo desbloquear.
5. Guion de demo: tráfico normal → ataque simulado → detección explicada → correo → bloqueo aprobado.
6. Backup: `pg_dump` diario por cron con rotación de 7 días.

**Aceptación del MVP:** demo reproducible de principio a fin. Tests en verde. RAM ≤ 5 GB bajo carga. Docs completas.

---

## 6. Iteraciones posteriores

### Iteración 2 – Bloqueo real con nftables
**Agente:** Host/Seguridad
1. `midas-blocker` (Go o Python, binario pequeño) como servicio **systemd en el host**:
   - Usuario dedicado, solo con `CAP_NET_ADMIN`.
   - Sin puertos de escucha.
   - Conexión a Postgres por `127.0.0.1` con un **rol de BD propio**: solo `SELECT/UPDATE` sobre `blocks` y `allowlist`.
2. Tabla `inet midas` con sets `midas_block_v4/v6` (`flags timeout`):
   - Regla en `input` para 80/443, porque Nginx corre en el host.
   - Regla en `DOCKER-USER` para los puertos publicados por contenedores.
   - `nft` atómico, nunca `flush ruleset`.
3. Ciclo cada 5 s:
   - Lee los `blocks` aprobados.
   - Revalida la allowlist y las IPs propias localmente (doble control).
   - Aplica con timeout = TTL y marca `aplicado`.
   - Para los revertidos o expirados, elimina la entrada y marca el estado.
   - Al reiniciar, reconcilia BD ↔ nft.
4. Modo `--dry-run` y un **kill switch** (`MIDAS_BLOCKER_ENABLED=false` o borrar la tabla `midas`) documentados.
5. Prueba obligatoria: tu IP de admin y la del VPS jamás terminan en el set. Probar desde una IP externa desechable.

**Aceptación:** de aprobado a aplicado en < 10 s. Al expirar, el tráfico se restablece solo. Un reinicio del host no deja reglas huérfanas.

### Iteración 3 – Tiempo real y escalado
- SSE (`/soc-api/stream`) con `LISTEN/NOTIFY` de Postgres en lugar de polling.
- Particionado mensual de `telemetry` y tabla de agregados por minuto para los gráficos.
- Reentrenamiento semanal programado con comparación de métricas antes de promover un modelo.

### Iteración 4 – Integraciones y endurecimiento
- Slack (webhook) usando el campo `slackAlerts` ya existente.
- Ingesta de logs de contenedores (Docker `json-file`) y de `auth.log` (SSH).
- 2FA para ADMIN, auditoría de inicios de sesión y reportes PDF/CSV.
- Geo-IP (MaxMind GeoLite2 local) como feature y en la UI.

---

## 7. Resumen de agentes

| Agente | Etapas | Entregable clave |
|---|---|---|
| Infra/DevOps | 1, 2 (Nginx/Vector), 6 (backups) | Stack Docker ≤ 5 GB en el VPS, sin Figma |
| Backend | 2, 3, 5 | Ingesta, `detections`, `blocks`, correo |
| ML | 3 (si las reglas van en Python), 4 | `ml-worker` con IF evaluado |
| Frontend | F | UI con datos reales por rol |
| QA/Seguridad | 6, revisión continua | Tests, pentest básico, carga |
| Host/Seguridad | Iteración 2 | `midas-blocker` con nftables |
| Documentación | 6 | README, despliegue, runbook, evaluación ML |

**Variables de entorno (`.env.example`):** `DATABASE_URI`, `PAYLOAD_SECRET`, `PUBLIC_URL`, `MIDAS_INGEST_TOKEN`, `MIDAS_SELF_IPS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ML_WORKER_URL`, `POSTGRES_PASSWORD`.
