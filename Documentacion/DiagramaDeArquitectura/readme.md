# Diagrama de arquitectura — MIDAS SIEM

![Diagrama de arquitectura de MIDAS SIEM](./img/diagramaArquitectura.png)

## Descripción de componentes y flujo de datos

La arquitectura de **MIDAS SIEM** está diseñada para ejecutarse en un VPS Linux (`148.113.247.81`) con un presupuesto estricto de memoria (**≤ 5 GB de RAM**), aislando la interfaz web de la ejecución de comandos del sistema operativo:

1. **Nginx del host (Reverse Proxy + Logs JSON)**
   - Termina TLS (Let's Encrypt) para `midas.xicode.site` (→ `127.0.0.1:3000`) y los proyectos alojados (`elclubdelatrivia.xicode.site` → `127.0.0.1:3001`, `xicode.site`).
   - Genera logs estructurados en `/var/log/nginx/midas/access.json` resolviendo la IP real detrás de Cloudflare (`http_cf_connecting_ip` → `http_x_forwarded_for` → `remote_addr`).
2. **Vector (Agente de recolección)**
   - Contenedor ligero (`mem_limit: 0.15 GB`) que lee en modo solo lectura (`/var/log/nginx/midas/access.json` y `/var/log/auth.log` para intentos SSH).
   - Envía lotes de hasta 1,000 eventos vía `POST /ingest/v1/events` autenticados con Bearer `MIDAS_INGEST_TOKEN`.
3. **Aplicación Web y API (`Next.js 16 + Payload 3.93.0`)**
   - Expuesta únicamente en `127.0.0.1:3000` (`mem_limit: 1.0 GB`).
   - **Ingesta y Detección**: valida y trunca campos no confiables, inserta en lotes SQL, actualiza estadísticas en `systems` y evalúa reglas deterministas `R01–R08` por ventanas de 60 segundos (`src/detection/rules.ts` y `engine.ts`).
   - **API SOC y Tiempo Real**: expone endpoints autenticados con JWT y control de acceso estricto (`overrideAccess: false`), canal Server-Sent Events (`GET /soc-api/stream`) y despacho de alertas por correo SMTP (Nodemailer) / Slack Webhook.
   - **Aislamiento**: la aplicación web **nunca** ejecuta comandos del sistema operativo.
4. **PostgreSQL 16 (Supabase)**
   - Base de datos administrada externa con IDs `uuid`, migraciones versionadas de Payload e índices compuestos `(system_id, timestamp)` e `(ip, timestamp)`. Ahorra 1.25 GB de RAM en el VPS (existe perfil opcional `--profile local-db`).
5. **`ml-worker` (`Python 3.12 + FastAPI + scikit-learn`)**
   - Contenedor (`mem_limit: 0.9 GB`) que extrae 15 features por ventana de 60 s y evalúa anomalías con `IsolationForest(n_estimators=200, contamination='auto', random_state=42)`.
   - Genera explicaciones en español basadas en el *z-score* de las top-3 características, ejecuta reentrenamiento semanal automático con promoción estricta (`AUC >= 0.85`) y aplica retención diaria (30 días normales, 90 días alertas/críticos).
6. **`midas-blocker` + `nftables` (Host `systemd`)**
   - Servicio sin privilegios de login (`midas-blocker`, `CAP_NET_ADMIN`, `MemoryMax=50M`) que consulta cada 5 s los bloqueos en estado `aprobado` en Postgres.
   - Aplica reglas atómicas en `nftables` (tabla `inet midas`, sets `midas_block_v4` y `midas_block_v6`) exclusivamente sobre los puertos HTTP/HTTPS (`80, 443`) sin tocar el puerto `22` (SSH), validando doblemente contra `allowlist`, `MIDAS_SELF_IPS`, redes privadas y rangos de Cloudflare.
