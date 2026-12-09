# Diccionario de Datos — MIDAS SIEM (PostgreSQL 16 / Payload 3.93.0)

Base de datos alojada en Supabase PostgreSQL con claves primarias `uuid`.

## 1. `systems` (Proyectos monitoreados)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | Identificador único del sistema |
| `code` | `text` | NOT NULL, UNIQUE | Código corto (ej. `TRIVIA`, `VPS-ROOT`) |
| `name` | `text` | NOT NULL, max 100 | Nombre legible del proyecto |
| `host` | `text` | NOT NULL, UNIQUE | Dominio FQDN válido (ej. `elclubdelatrivia.xicode.site`) |
| `architecture` | `text` | NOT NULL, max 200 | Descripción de arquitectura/puerto |
| `threshold` | `number` | NOT NULL, [0.01..1], def 0.85 | Umbral de severidad crítica |
| `thresholdLabel` | `select` | `Crítico` \| `Alerta` | Etiqueta del umbral |
| `tokenHint` / `tokenHash` | `text` | `tokenHash` oculto | Huella y hash del token de sistema |
| `status` | `select` | `online` \| `waiting` | Estado de recepción de telemetría |
| `lastSeen` | `timestamptz` | NULL | Último evento recibido |
| `eventCount` / `normalCount` / `anomalyCount` | `number` | def 0 | Contadores agregados |

## 2. `telemetry` (Eventos de ingesta)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | Identificador del evento |
| `system` | `uuid` | FK → `systems`, INDEX | Sistema origen |
| `eventNumber` | `number` | NOT NULL, INDEX | Número secuencial por lote |
| `timestamp` | `timestamptz` | NOT NULL, INDEX | Marca temporal real del log |
| `host` | `text` | INDEX | Host HTTP recibido |
| `ip` | `text` | NOT NULL, INDEX | IP real del cliente (tras Cloudflare) |
| `method` | `select` | GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS/WS/OTHER | Método HTTP o canal |
| `endpoint` | `text` | NOT NULL | URI truncada y sanitizada |
| `code` | `number` | NOT NULL | Código de estado HTTP |
| `bytes` / `requestTime` | `number` | def 0 | Tamaño de respuesta y latencia (s) |
| `userAgent` / `referer` | `text` | NULL | Cabeceras HTTP truncadas |
| `ruleHits` | `jsonb` | NULL | Reglas disparadas (`R01–R08`) |
| `mlScore` / `finalScore` / `score` | `number` | [0..1] | Puntaje ML, combinado y final |
| `severity` | `select` | `normal` \| `alerta` \| `critico` | Clasificación operativa |
| `processed` | `boolean` | def `false`, INDEX | Procesado por `ml-worker` |

**Índices compuestos:** `(system_id, timestamp)`, `(ip, timestamp)`.

## 3. `detections` (Incidentes por ventana de 60s)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | Identificador de la detección |
| `system` | `uuid` | FK → `systems`, INDEX | Sistema afectado |
| `ip` | `text` | NOT NULL, INDEX | IP agresora |
| `windowStart` / `windowEnd` | `timestamptz` | NOT NULL | Ventana de agregación (60 s) |
| `source` | `select` | `rule` \| `ml` \| `both` | Origen de la detección |
| `ruleIds` | `jsonb` | NULL | Lista de reglas disparadas |
| `mlScore` / `finalScore` | `number` | [0..1] | Puntaje ML y combinado |
| `severity` | `select` | `normal` \| `alerta` \| `critico` | Severidad del incidente |
| `explanation` | `textarea` | NOT NULL | Explicación legible en español |
| `eventCount` | `number` | NOT NULL, def 1 | Eventos agrupados en la ventana |
| `status` | `select` | `abierta` \| `reconocida` \| `falso_positivo` \| `cerrada` | Estado del ciclo de vida |

## 4. `blocks` (Gestión de bloqueos de IP)
| Campo | Tipo | Restricciones | Descripción |
|---|---|---|---|
| `id` | `uuid` | PK | Identificador del bloqueo |
| `ip` | `text` | NOT NULL, INDEX | IPv4/IPv6 o CIDR (validado por `ip-guard.ts`) |
| `system` / `detection` | `uuid` | FK → `systems` / `detections` | Contexto del bloqueo |
| `reason` | `textarea` | NOT NULL, max 500 | Motivo del bloqueo |
| `ttlMinutes` | `number` | [5..1440], def 60 | Duración en minutos |
| `expiresAt` | `timestamptz` | INDEX | Fecha de expiración |
| `status` | `select` | `propuesto` \| `aprobado` \| `aplicado` \| `expirado` \| `revertido` \| `rechazado` \| `error` | Estado en el flujo de aprobación y `midas-blocker` |
| `requestedBy` / `approvedBy` | `text` | `approvedBy` solo ADMIN | Operador solicitante y aprobador |
| `auto` | `boolean` | def `false` | Auto-aprobado por regla de alta certeza |

## 5. `allowlist`
- `id` (`uuid` PK), `ip` (`text` UNIQUE, IPv4/IPv6/CIDR), `reason` (`text` max 240), `active` (`boolean`, def `true`).

## 6. `notifications`
- `id` (`uuid` PK), `detection` (FK), `system` (FK), `ip`, `recipient`, `channel` (`email` \| `slack`), `status` (`sent` \| `error` \| `skipped`), `subject`, `error`, `sentAt` (`timestamptz`).

## 7. `soc_actions` (Bitácora forense inmutable)
- `id` (`uuid` PK), `event` (FK `telemetry`), `detection` (FK), `block` (FK), `operator` (FK `users`), `action` (`Reconocido`, `Falso positivo`, `Cerrado`, `Bloqueo solicitado`, `Bloqueo aprobado`, `Bloqueo rechazado`, `Bloqueo revertido`, `Reenvío solicitado`, `Nota`), `message` (max 2000).

## 8. `users` (Operadores SOC) y `admins` (CMS)
- `users`: `id` (`uuid`), `email` (UQ), `name` (max 100), `role` (`ADMIN` \| `ANALISTA_SOC` \| `AUDITOR`), `status` (`active` \| `inactive`), `emailAlerts`, `slackAlerts`, `lastAccessLabel`, `activeSystem` (FK `systems`).
- `admins`: `id` (`uuid`), `email` (UQ), autenticación Payload `/admin`.

## 9. `ml_models` y `media`
- `ml_models`: `id` (`uuid`), `version` (UQ), `trainedAt`, `sampleCount`, `features` (`jsonb`), `metrics` (`jsonb`), `active` (`boolean`).
- `media`: `id` (`uuid`), `alt`, metadatos de carga de Payload.
