<div align="center">

<img align="left" src="/Logos/midas-bee-dark.png" width="80" alt="MIDAS"/>

# 🐝 ` M I D A S · S I E M `

# ⚙️ BACKEND · SIEM

**INGESTA, DETECCIÓN Y RESPUESTA SOBRE LOGS DE NGINX**

</div>

## Descripción

La aplicación principal de MIDAS vive en [`backend/`](./backend): Next.js 16 + Payload 3.93 (Postgres), con el servicio ML en Python (`ml-worker/`) y la configuración de despliegue (`deploy/`).

## Cómo ejecutar

```bash
cd backend
cp .env.example .env
pnpm install
pnpm migrate
pnpm seed
pnpm dev
```

## Mapa de `backend/`

| Carpeta | Contenido |
|---|---|
| `src/` | App Next.js + Payload (colecciones, componentes, detección, migraciones) |
| `scripts/` | Seed y utilidades |
| `tests/` · `e2e/` | Pruebas unitarias y Playwright |
| `public/` | Recursos estáticos |
| `deploy/` | Nginx, Vector y blocker del host |
| `ml-worker/` | Servicio Python (Isolation Forest) |
| `docs/` | Plan, changelog, despliegue y runbook |
