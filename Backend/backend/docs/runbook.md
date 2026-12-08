# Runbook Operativo SOC – MIDAS SIEM

## 1. Qué hacer ante una Alerta Crítica (`Score >= 0.75`)

1. **Abrir la pestaña «Detecciones»** en `https://midas.xicode.site`.
2. Revisar la tarjeta de la detección:
   - **Fuente**: Verifica si fue disparada por una regla determinista (`R01`–`R08`), por `Isolation Forest` (`ML`) o por ambos (`Reglas + ML`).
   - **Explicación**: Lee el motivo específico (p. ej. `R01 Fuerza bruta`, `R05 Ruta sensible /.env`, o las 3 variables con mayor desviación $\sigma$ en Isolation Forest).
3. **Clasificar la detección**:
   - Si es un ataque real en investigación: haz clic en **Reconocer**.
   - Si corresponde a pruebas propias autorizadas o tráfico legítimo inusual: haz clic en **Falso positivo** (y si es una IP fija de confianza, un `ADMIN` puede agregarla a la **Allowlist** en la pestaña **Bloqueos**).
   - Una vez mitigado el incidente: haz clic en **Cerrar**.

---

## 2. Cómo Proponer, Aprobar o Revertir un Bloqueo de IP

1. **Auto-propuestas**:
   - Las reglas de certeza alta (`R01` Fuerza bruta, `R05` Path traversal/archivos sensibles, `R06` Escáner automatizado) crean automáticamente un registro de bloqueo con estado `aprobado` y `TTL = 60 min`, siempre que la IP no esté en la **Allowlist**.
2. **Propuesta manual (`ANALISTA_SOC` o `ADMIN`)**:
   - Desde una detección o desde la pestaña **Bloqueos**, ingresa la IP/CIDR, el motivo y el TTL (en minutos) y pulsa **Proponer**.
3. **Aprobación o Rechazo (`ADMIN` exclusivamente)**:
   - En la pestaña **Bloqueos** → filtro **Pendientes**, el administrador revisa el motivo y pulsa **Aprobar** o **Rechazar**.
4. **Cómo Desbloquear / Revertir una IP bloqueada por error**:
   - Entra a la pestaña **Bloqueos** → filtro **Activos**.
   - Localiza la dirección IP y haz clic en **Revertir** (cambia su estado a `revertido` inmediatamente y deja constancia en la bitácora de auditoría `soc-actions`). En menos de 10 segundos `midas-blocker` retirará la IP del set `midas_block_v4` / `midas_block_v6` en `nftables`.
   - Si deseas evitar que vuelva a proponerse, agrégala en la sección inferior **Lista blanca global (Allowlist)**.

---

## 3. Kill Switch de Emergencia para `midas-blocker` (`nftables`)

Si necesitas desactivar inmediatamente todos los bloqueos del firewall en el host del VPS por SSH:

```bash
# Opción 1: Detener el servicio y limpiar la tabla inet midas (no afecta reglas de Docker ni SSH)
sudo systemctl stop midas-blocker
sudo nft delete table inet midas

# Opción 2: Activar el Kill Switch permanente en configuración
sudo sed -i 's/MIDAS_BLOCKER_ENABLED=true/MIDAS_BLOCKER_ENABLED=false/' /etc/midas-blocker/midas-blocker.env
sudo systemctl restart midas-blocker

# Inspeccionar IPs actualmente bloqueadas en el kernel:
sudo nft list table inet midas
```
