# Diagrama de workflow — MIDAS SIEM

![Workflow operativo de MIDAS SIEM](./workflow.png)

## Flujo operativo paso a paso

1. **Ingesta (`Nginx + auth.log → Vector → POST /ingest/v1/events`)**: Vector lee en modo solo lectura `/var/log/nginx/midas/access.json` y `/var/log/auth.log`, agrupa hasta 1,000 eventos y los envía autenticados con `MIDAS_INGEST_TOKEN`.
2. **Motor de reglas deterministas (`R01–R08`)**: Agrupa eventos por ventana de 60 s (`IP + sistema`), evalúa reglas en `Backend/backend/src/detection/rules.ts` y valida IPs protegidas con `ip-guard.ts`.
3. **Detección por Machine Learning (`ml-worker`)**: Calcula 15 características estadísticas por ventana de 60 s con `IsolationForest` (`n_estimators=200`), genera explicación en español con el *z-score* de las 3 variables más desviadas y actualiza `detections`.
4. **Alertas y Triaje en Tiempo Real**: Despacha correo SMTP (Nodemailer, deduplicación de 15 min) y Webhook a Slack; notifica al panel vía Server-Sent Events (`GET /soc-api/stream`) para triaje (`abierta` → `reconocida` / `falso_positivo` / `cerrada`).
5. **Contención (`blocks` → `midas-blocker` → `nftables`)**: Las reglas de alta certeza (`R01`, `R05`, `R06`) auto-proponen bloqueo (`aprobado`, TTL 60 min); las demás requieren propuesta de `ANALISTA_SOC` y aprobación de `ADMIN`. El servicio `midas-blocker` en el host aplica las reglas en `nftables` (puertos 80 y 443) en `< 10 s`.

## Archivos y recursos

- [workflow.html](./workflow.html) — Diagrama interactivo con inspector de nodos y modo claro/oscuro
- [capturas/workflow-claro.png](./capturas/workflow-claro.png) y [capturas/workflow-oscuro.png](./capturas/workflow-oscuro.png) — Capturas del diagrama en ambos temas
- [assets/logos/](./assets/logos/) — Logotipos oficiales de XICODE y MIDAS
- [assets/icons/](./assets/icons/) — 6 íconos vectoriales SVG del flujo operativo
