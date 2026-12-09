# Frontend · diseño y prototipos — MIDAS SIEM

Entregables de experiencia de usuario e interfaz web del panel SOC. El código productivo vive en [`Backend/backend/src/components/`](../Backend/backend/src/components/).

## Arquitectura del Frontend

```mermaid
flowchart LR
  UI["App.tsx (Estado + SSE /soc-api/stream)"] --> R["DashboardView (Resumen)"]
  UI --> E["EventsView (Eventos / LOG)"]
  UI --> D["DetectionsView (Incidentes + Cierre)"]
  UI --> B["BlocksView (Bloqueos + Allowlist)"]
  UI --> M["SocManagement (Sistemas + Usuarios)"]
```

## Carpetas incluidas

- [`Web/`](./Web/) — Wireframes, capturas del prototipo real y diagramas de secuencia
- [`Prompts/`](./Prompts/) — Ficha del modelo de IA, compilación de prompts y bitácora
