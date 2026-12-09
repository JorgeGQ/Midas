# Compilación de Prompts — MIDAS SIEM

## 1. Refactorización de Frontend con Datos Reales (Etapa F)
> "Divide `src/App.tsx` en componentes modulares (`DashboardView.tsx`, `EventsView.tsx`, `DetectionsView.tsx`, `BlocksView.tsx`) manteniendo la estética oscura/clara y el idioma español. Elimina todos los datos simulados y conecta todas las métricas, gráficas de tráfico por minuto (`minuteSeries`), vectores, top IPs, detecciones, bloqueos y allowlist a `GET /soc-api/data` y al canal SSE `GET /soc-api/stream`."

## 2. Mejoras de UI de Incidentes y Rendimiento
> "En `DetectionsView.tsx` muestra primero los incidentes activos (`abierta` / `reconocida`), colapsa el historial cerrado y agrega el botón 'Cerrar todos' por sistema (auditado en `soc-actions` y deshabilitado para `AUDITOR`). En `EventsView.tsx`, muestra los eventos con `score < 0.65` como `LOG` sin badge de severidad. Limita recargas SSE a 1 cada 3 s."

## 3. Diagrama de Arquitectura y Modelo de Datos
> "Genera el diagrama de arquitectura de componentes y el Modelo Entidad-Relación (MER) + diccionario de datos + `schema.sql` 100 % alineados con `Backend/backend/docker-compose.yml`, `src/collections/*.ts` y `src/migrations/*.ts` (Next.js 16 + Payload 3.93.0 + Supabase PostgreSQL + `ml-worker` + `midas-blocker`/`nftables`)."

## 4. Diagramas de Secuencia (Mermaid → SVG/PNG)
> "Elabora los diagramas de secuencia en Mermaid para: (1) Login y SSE, (2) Ingesta Nginx/Vector, (3) Detección híbrida (Reglas `R01–R08` + Isolation Forest + SMTP/Slack), y (4) Aprobación y bloqueo real en `nftables`, y expórtalos a SVG y PNG."

## 5. Wireframes, Gantt Interactivo y Business Model Canvas
> "Genera wireframes de media fidelidad (SVG + PNG) para las 6 vistas del panel SOC, un cronograma Gantt interactivo de 12 semanas (`21 sep – 15 dic 2026`) con los 6 integrantes de la Célula Xicode y las etapas reales, y la página interactiva del Business Model Canvas de 9 bloques."
