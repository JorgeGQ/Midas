# Cómo Agregar un Proyecto al Monitoreo de MIDAS

Para incorporar un nuevo sitio o servicio alojado en el VPS al monitoreo de MIDAS SIEM:

## Paso 1: Añadir el log JSON en el bloque `server {}` de Nginx

Abre el archivo del virtual host en `/etc/nginx/sites-available/tu-proyecto.xicode.site` y añade la directiva `access_log` apuntando a `/var/log/nginx/midas/access.json` con el formato `midas_json` (**sin eliminar** el `access_log` original si lo usa otro proceso):

```nginx
server {
    server_name tu-proyecto.xicode.site;
    access_log /var/log/nginx/midas/access.json midas_json;

    location / {
        proxy_pass http://127.0.0.1:PUERTO;
        ...
    }
}
```

Valida y recarga Nginx sin interrumpir el servicio:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## Paso 2: Registrar el sistema en la Consola de MIDAS

1. Inicia sesión en `https://midas.xicode.site` con una cuenta con rol `ADMIN` o `ANALISTA_SOC`.
2. Dirígete a la pestaña **Sistemas** → **Registrar nuevo sistema**.
3. Completa los campos:
   - **Nombre del sistema**: Nombre descriptivo de la aplicación.
   - **Host / Dominio**: `tu-proyecto.xicode.site` (debe coincidir exactamente con el header `Host` que recibe Nginx).
   - **Arquitectura**: Descripción breve (p. ej. `Docker + Nginx Host TLS`).
   - **Umbral de detección**: `0.75` (recomendado por defecto).
4. En menos de 10 segundos tras la primera visita al nuevo dominio, Vector enviará los eventos y el estado del sistema cambiará automáticamente a **Online**.
