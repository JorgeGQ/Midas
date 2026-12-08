# Guía de Despliegue en el VPS (`148.113.247.81`)

## 1. Presupuesto de memoria y compilación fuera del VPS

El VPS cuenta con `7.6 GiB` de RAM y aloja otros contenedores. Para respetar el límite de memoria (`<= 5 GB` total y `< 2.5 GB` en uso):
- **Nunca ejecutar `next build` dentro del VPS.**
- Compilar las imágenes localmente con Podman/Docker y transferirlas comprimidas por SSH. Los `podman build` se ejecutan desde `Backend/backend/`, y `~/midas` en el VPS corresponde al contenido de `Backend/backend/`:

```bash
podman build -t midas-app:latest .
podman build -t midas-ml-worker:latest ./ml-worker

podman save --format docker-archive midas-app:latest | gzip | \
  ssh ubuntu@148.113.247.81 'gunzip | docker load && docker tag localhost/midas-app:latest midas-app:latest'

podman save --format docker-archive midas-ml-worker:latest | gzip | \
  ssh ubuntu@148.113.247.81 'gunzip | docker load && docker tag localhost/midas-ml-worker:latest midas-ml-worker:latest'
```

## 2. Levantar servicios en el VPS

```bash
cd ~/midas
docker compose --profile ingest --profile ml up -d --no-build
docker stats --no-stream
```

## 3. Configuración de Nginx y Certbot

1. Formato JSON en `/etc/nginx/conf.d/midas-log.conf` (`deploy/nginx/midas-log.conf`).
2. Virtual host en `/etc/nginx/sites-available/midas.xicode.site` (`deploy/nginx/midas.conf`), el cual bloquea `/ingest/` desde Internet con `HTTP 404` y redirige tráfico web a `http://127.0.0.1:3000`.
3. Certificado TLS emitido por Certbot:
   ```bash
   sudo certbot --nginx -d midas.xicode.site --non-interactive --agree-tos --redirect
   ```

## 4. Respaldo diario de Base de Datos (Rotación de 7 días)

Cron configurado en `/etc/cron.daily/midas-pg-backup` (o crontab de `ubuntu`):

```bash
#!/usr/bin/env bash
set -euo pipefail
BACKUP_DIR="/home/ubuntu/midas/backups"
mkdir -p "$BACKUP_DIR"
source /home/ubuntu/midas/.env
pg_dump "$DATABASE_URI" | gzip > "$BACKUP_DIR/midas_$(date +%F).sql.gz"
find "$BACKUP_DIR" -name "midas_*.sql.gz" -mtime +7 -delete
```
