# MIDAS SIEM v1.0

SIEM/SOC ligero para el monitoreo de proyectos desplegados en el VPS (`148.113.247.81`). Ingesta en tiempo real los logs de acceso de Nginx mediante **Vector**, evalúa amenazas combinando reglas heurísticas (**R01–R08**) con un modelo **Isolation Forest**, despacha alertas por correo y gestiona propuestas y aprobaciones de bloqueo de direcciones IP con lista blanca (allowlist).

- **Consola en producción:** `https://midas.xicode.site`
- **Sistemas monitoreados:**
  - `elclubdelatrivia.xicode.site` (*El Club de la Trivia*)
  - `xicode.site` (*VPS Default / Dominio Raíz e IP pública*)

---

## Arquitectura

1. **Nginx del Host (`/etc/nginx/conf.d/midas-log.conf`)**: Escribe cada petición HTTP en formato JSON (`midas_json`) en `/var/log/nginx/midas/access.json`, incluyendo `http_cf_connecting_ip` y `http_x_forwarded_for` para extraer la IP real detrás de Cloudflare.
2. **Vector (`deploy/vector/vector.yaml`)**: Lee `/var/log/nginx/midas/*.json` en modo solo lectura, filtra tráfico interno de MIDAS y envía lotes (`<= 500` eventos o cada `2 s`) a `POST http://app:3000/ingest/v1/events` autenticado con `MIDAS_INGEST_TOKEN`.
3. **Aplicación Web y API (`Next.js 16 + Payload 3.93.0`)**:
   - Valida, sanitiza e inserta telemetría por lotes en PostgreSQL (Supabase).
   - Evalúa las reglas deterministas `R01–R08` en ventanas de 60 segundos, genera detecciones correlacionadas (`detections`), crea auto-propuestas de bloqueo (`blocks`) y envía correos deduplicados (`notifications`).
4. **Worker de Machine Learning (`ml-worker/`)**: Servicio Python 3.12 (`FastAPI + scikit-learn`) que extrae 15 features por ventana de 60 s (`IP + sistema`), entrena y puntúa con `IsolationForest(n_estimators=200)` y explica las 3 variables con mayor desviación (`z-score`).

---

## Comandos de desarrollo

```bash
pnpm install
pnpm dev              # Servidor de desarrollo en http://localhost:3000
pnpm typecheck        # Verificación estricta de tipos TypeScript
pnpm test             # Pruebas unitarias (RBAC, Allowlist/IP y Reglas R01-R08)
pnpm build            # Compilación de producción
pnpm seed             # Poblar usuarios por rol, sistemas, allowlist y modelo base
pnpm migrate          # Aplicar migraciones de base de datos
```

---

## Documentación adicional

- [Plan técnico por etapas](docs/plan.md)
- [Guía de despliegue, Nginx, SSL y backups](docs/despliegue.md)
- [Cómo agregar un nuevo proyecto al monitoreo](docs/agregar-proyecto.md)
- [Evaluación del modelo Isolation Forest](docs/ml-evaluacion.md)
- [Runbook operativo ante alertas y bloqueos](docs/runbook.md)
- [Changelog por etapa](docs/CHANGELOG.md)
