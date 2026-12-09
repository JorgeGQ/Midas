# Prompts de creación — MIDAS SIEM

## Ficha del modelo de IA utilizado

| Campo | Detalle |
|---|---|
| **Herramienta / Agente** | Antigravity (Google Deepmind) · Gemini |
| **Propósito en el proyecto** | Diseño modular de interfaz SIEM en español, refactorización de componentes React/Next.js 16, generación de diagramas técnicos, wireframes, cronograma Gantt, Business Model Canvas y pruebas E2E con Playwright |
| **Contexto técnico** | Next.js 16 + Payload 3.93.0 + PostgreSQL 16 (Supabase) + Tailwind 4 + `ml-worker` (Python FastAPI / Isolation Forest) + `midas-blocker` (`nftables`) |
| **Restricciones aplicadas** | Cero credenciales prellenadas, UI 100 % en español, sanitización de logs no confiables, `overrideAccess: false` en APIs de usuario |

## Documentos incluidos

- [TODOS_LOS_PROMPTS.md](./TODOS_LOS_PROMPTS.md) — Compilación de prompts estructurados por módulo y entregable
- [bitacora_prompts.md](./bitacora_prompts.md) — Bitácora cronológica de sesiones y resultados verificados
