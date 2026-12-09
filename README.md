<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./Logos/xicode/oscuro/xicode-512.png">
  <source media="(prefers-color-scheme: light)" srcset="./Logos/xicode/claro/xicode-512.png">
  <img align="left" src="./Logos/xicode/claro/xicode-512.png" width="92" alt="XICODE"/>
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./Logos/midas-bee-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="./Logos/midas-bee-light.png">
  <img align="right" src="./Logos/midas-bee-light.png" width="84" alt="MIDAS SIEM"/>
</picture>

<br>

# MIDAS SIEM
**MONITOR INTELIGENTE DE DEFENSA Y ANÁLISIS DE SISTEMAS**

<br>

<img src="https://img.shields.io/badge/PROYECTO-MIDAS_SIEM-263EC5?style=for-the-badge&labelColor=0B0D12" alt="MIDAS SIEM" />
<img src="https://img.shields.io/badge/EMPRESA-XICODE-0B0D12?style=for-the-badge&labelColor=263EC5" alt="XICODE" />
<img src="https://img.shields.io/badge/NEXT.JS-16-0B0D12?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
<img src="https://img.shields.io/badge/PAYLOAD-3.93.0-263EC5?style=for-the-badge&logo=payloadcms&logoColor=white" alt="Payload 3.93.0" />
<img src="https://img.shields.io/badge/POSTGRESQL-16_SUPABASE-3ECF8E?style=for-the-badge&logo=supabase&logoColor=black" alt="Supabase PostgreSQL" />
<img src="https://img.shields.io/badge/PYTHON-3.12_FASTAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
<img src="https://img.shields.io/badge/SCIKIT--LEARN-ISOLATION_FOREST-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white" alt="Scikit-Learn" />
<img src="https://img.shields.io/badge/FIREWALL-NFTABLES-C8E636?style=for-the-badge&logo=linux&logoColor=black" alt="nftables" />
<img src="https://img.shields.io/badge/DOCKER-COMPOSE-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker Compose" />

<br><br>

### DETECCIÓN HÍBRIDA · TELEMETRÍA EN TIEMPO REAL · CONTENCIÓN AUDITABLE

**SIEM/IDS ligero (≤ 5 GB RAM) para proyectos alojados en VPS: ingesta de logs Nginx/SSH, reglas deterministas `R01–R08`, Isolation Forest explicable, alertas SMTP/Slack y bloqueo real en `nftables` con aprobación RBAC.**

<br>

[![Producción MIDAS](https://img.shields.io/badge/PRODUCCIÓN-MIDAS.XICODE.SITE-263EC5?style=for-the-badge&labelColor=0B0D12&logo=nginx&logoColor=white)](https://midas.xicode.site)
[![Landing Page XICODE](https://img.shields.io/badge/LANDING_PAGE-XICODE.SITE-C8E636?style=for-the-badge&labelColor=0B0D12)](https://xicode.site)

</div>

---

<a id="indice"></a>

<img src="https://img.shields.io/badge/00-ÍNDICE_DEL_EXPEDIENTE-0B0D12?style=for-the-badge&labelColor=C8E636" alt="Índice del expediente" />

1. [Identidad del proyecto](#identidad-del-proyecto)
2. [Descripción general](#descripcion-general)
3. [Problemática](#problematica)
4. [Justificación](#justificacion)
5. [Objetivos](#objetivos)
6. [Público objetivo](#publico-objetivo)
7. [Propuesta de valor](#propuesta-de-valor)
8. [Solución propuesta y funcionamiento](#solucion-propuesta)
9. [Alcance de la implementación](#alcance)
10. [Arquitectura del sistema](#arquitectura)
11. [Modelo de datos y diccionario](#modelo-datos)
12. [Gestión y planificación del proyecto](#gestion-planificacion)
    - [Diagrama de Workflow](#workflow)
    - [Diagrama de Gantt](#gantt)
13. [Tecnologías implementadas](#tecnologias)
14. [Roles de usuario y control de acceso (RBAC)](#roles)
15. [Diagramas de secuencia y arquitectura técnica del frontend](#secuencias)
16. [Productos y diseño de interfaces](#productos)
    - [Diagrama General de Pantallas](#diagrama-general)
    - [Sketches de la aplicación](#sketches)
    - [Wireframes de la aplicación](#wireframes)
    - [Diseño y Prototipo en Figma](#figma)
17. [Business Model Canvas](#business-model-canvas)
18. [Evaluación del proyecto](#evaluacion)
19. [Relación con el ODS 9](#ods-9)
20. [Estado del proyecto y despliegue](#estado)
21. [Integrantes del equipo](#equipo)

---

<a id="identidad-del-proyecto"></a>

<img src="https://img.shields.io/badge/01-IDENTIDAD_DEL_PROYECTO-263EC5?style=for-the-badge&labelColor=0B0D12" alt="01 Identidad del proyecto" />

**XICODE** es la organización desarrolladora del proyecto. **MIDAS** (*Monitor Inteligente de Defensa y Análisis de Sistemas*) es el sistema producto documentado en este repositorio.

- **Estilo de la documentación (XICODE):** el diseño de este expediente, portal y diagramas responde a la identidad visual de la empresa: Neo-brutalismo técnico con bordes de `2px` y sombras duras.
- **Paleta de colores (MIDAS):** la paleta presentada a continuación corresponde exclusivamente al producto (Navy `#183E5B`, superficies claro/oscuro y semáforo Verde/Ámbar/Rojo de la consola SOC).

### Logotipos

| Empresa (XICODE) | Producto (MIDAS SIEM) |
|:---:|:---:|
| <img src="./Logos/xicode/claro/xicode-512.png" alt="Logo XICODE" height="135"> | <img src="./Logos/midas-bee-light.png" alt="Logo MIDAS SIEM" height="135"> |

### Paleta de colores de MIDAS (producto)

<div align="center">

<img src="./Logos/Paleta_Colores.png" alt="Paleta de colores de MIDAS SIEM" width="92%">

</div>

[Portal Unificado de Documentación (en vivo)](https://midasdocs.xicode.site/Documentacion/) · [Volver al índice](#indice)

---

<a id="descripcion-general"></a>

<img src="https://img.shields.io/badge/02-DESCRIPCIÓN_GENERAL-263EC5?style=for-the-badge&labelColor=0B0D12" alt="02 Descripción general" />

**MIDAS SIEM** es una plataforma de detección de intrusiones (IDS) y gestión de eventos de seguridad (SIEM) ligera, diseñada para proteger servicios web alojados en un servidor VPS con recursos acotados (**≤ 5 GB de RAM**).

El sistema ingesta en tiempo real los registros estructurados de **Nginx** (`/var/log/nginx/midas/access.json`) y los intentos de autenticación **SSH** (`/var/log/auth.log`) mediante **Vector**, los persiste en **PostgreSQL 16 (Supabase)** a través de **Next.js 16 + Payload 3.93.0**, evalúa cada ventana de 60 segundos con un **motor híbrido** (reglas deterministas `R01–R08` + **Isolation Forest** en `ml-worker`), notifica incidentes críticos por correo SMTP/Slack y aplica bloqueos de red reales mediante un agente desacoplado en el host (`midas-blocker` + **`nftables`**).

Servicios monitoreados en producción (`148.113.247.81`):

- **El Club de la Trivia** (`elclubdelatrivia.xicode.site` → `127.0.0.1:3001`)
- **Dominio raíz / VHost Default** (`xicode.site`)
- **Consola MIDAS SIEM** (`https://midas.xicode.site` → `127.0.0.1:3000`, TLS Let's Encrypt)

[Volver al índice](#indice)

---

<a id="problematica"></a>

<img src="https://img.shields.io/badge/03-PROBLEMÁTICA-263EC5?style=for-the-badge&labelColor=0B0D12" alt="03 Problemática" />

Las pequeñas y medianas organizaciones, instituciones educativas y administradores de VPS independientes enfrentan una detección tardía o nula de intrusiones (tiempos de exposición superiores a 72 horas) debido a cuatro barreras estructurales:

1. **Barrera económica:** los SIEM comerciales (Splunk Enterprise, Elastic Security Enterprise, AWS GuardDuty) facturan por volumen diario indexado, superando la capacidad operativa de una PyME o institución académica.
2. **Barrera de opacidad (caja negra):** los motores propietarios no permiten auditar por qué una alerta se disparó ni recalibrar umbrales a la línea base local del tráfico.
3. **Insuficiencia de firmas estáticas:** las reglas tradicionales fallan ante ataques con rotación de IP/User-Agent, saturación HTTP capa 7 o comportamientos de día cero que requieren análisis estadístico de distribución por ventana temporal.
4. **Barrera de recursos:** desplegar un stack JVM/ELK completo supera con facilidad la memoria disponible en un VPS compartido.

[Volver al índice](#indice)

---

<a id="justificacion"></a>

<img src="https://img.shields.io/badge/04-JUSTIFICACIÓN-263EC5?style=for-the-badge&labelColor=0B0D12" alt="04 Justificación" />

MIDAS ataca la causa raíz —la ausencia de una alternativa **asequible, auditable y ligera**— desde cuatro ejes verificables:

- **Técnica:** arquitectura desacoplada en contenedores (`Next.js 16 + Payload 3.93.0`, `FastAPI + scikit-learn`, `Vector`) con base de datos PostgreSQL 16 administrada en Supabase y bloqueo aislado en el host (`midas-blocker` + `nftables`). Consume **≤ 5 GB de RAM** totales sin sacrificar latencia.
- **Operativa:** la consola web en español traduce los puntajes estadísticos en un **semáforo de tres estados** (`Normal / Alerta / Crítico`) y explica cada detección con las **top-3 características más desviadas** (*z-score*), permitiendo operar el sistema sin formación avanzada en ciencia de datos.
- **De seguridad (aislamiento):** la aplicación web **nunca** ejecuta comandos del sistema operativo; la contención perimetral recae exclusivamente en un servicio `systemd` con privilegio mínimo (`CAP_NET_ADMIN`) que protege el puerto `22` (SSH) y revalida la `allowlist`.
- **Académica y social:** conforma un laboratorio vivo reproducible en la UTXJ para prácticas de ingeniería de software, aprendizaje automático y seguridad ofensiva controlada (*Red Team*).

[Volver al índice](#indice)

---

<a id="objetivos"></a>

<img src="https://img.shields.io/badge/05-OBJETIVOS-263EC5?style=for-the-badge&labelColor=0B0D12" alt="05 Objetivos" />

### Objetivo general
Desarrollar, desplegar y validar **MIDAS SIEM**, un sistema ligero de detección de intrusiones y gestión de eventos de seguridad basado en reglas deterministas e Inteligencia Artificial no supervisada (*Isolation Forest*), con alertas automatizadas, control de acceso por roles (RBAC) y bloqueo perimetral controlado mediante `nftables` para infraestructura VPS.

### Objetivos específicos
1. **Ingesta y persistencia segura:** recolectar en tiempo real los logs JSON de Nginx (resolviendo IP real detrás de Cloudflare) y `/var/log/auth.log` (SSH) vía Vector, almacenándolos con sanitización en PostgreSQL 16 (Supabase) con índices compuestos.
2. **Detección híbrida explicable:** combinar un motor determinista de 8 reglas (`R01–R08`) con un microservicio Python (`ml-worker`) que ejecuta `IsolationForest` (200 árboles, 15 características por ventana de 60 s) y genera explicaciones automáticas en español mediante *z-score*.
3. **Notificación y tiempo real:** despachar alertas deduplicadas por correo SMTP (Nodemailer) y Slack Webhook, actualizando la consola web mediante **Server-Sent Events (`GET /soc-api/stream`)** con latencia `< 250 ms`.
4. **Contención con aprobación y anti-lockout:** implementar un flujo RBAC (`ADMIN`, `ANALISTA_SOC`, `AUDITOR`) para proponer, aprobar y revertir bloqueos aplicados atómicamente en `nftables` (puertos `80` y `443`) sin afectar SSH (`22`), Allowlist ni rangos de Cloudflare.
5. **Verificación integral:** validar el sistema mediante pruebas unitarias de seguridad (`pnpm test`), pruebas E2E de interfaz (`pnpm test:e2e` con Playwright) y simulaciones ofensivas controladas del Red Team.

[Volver al índice](#indice)

---

<a id="publico-objetivo"></a>

<img src="https://img.shields.io/badge/06-PÚBLICO_OBJETIVO-263EC5?style=for-the-badge&labelColor=0B0D12" alt="06 Público objetivo" />

| Segmento | Rol frente a MIDAS SIEM | Necesidad resuelta |
|---|---|---|
| **PyMEs mexicanas** | Adoptantes operativos sin equipo SOC dedicado | Visibilidad de ataques HTTP/SSH sin licencias anuales comerciales. |
| **Instituciones educativas (UTXJ)** | Laboratorio vivo de ciberseguridad e IA | Entorno real y auditable para prácticas de ingeniería y pruebas Red Team. |
| **Administradores de VPS / DevOps** | Operadores de múltiples apps tras Nginx/Docker | Monitoreo unificado por dominio, alertas oportunas y contención segura con `nftables`. |

[Volver al índice](#indice)

---

<a id="propuesta-de-valor"></a>

<img src="https://img.shields.io/badge/07-PROPUESTA_DE_VALOR-263EC5?style=for-the-badge&labelColor=0B0D12" alt="07 Propuesta de valor" />

- **Cero licencias propietarias y bajo consumo:** arquitectura 100 % código abierto diseñada para operar bajo un límite estricto de **≤ 5 GB de RAM** (la app Next.js en producción opera en `~65.7 MiB` en reposo).
- **IA explicable sin cajas negras:** cada anomalía marcada por *Isolation Forest* indica su puntaje (`mlScore` / `finalScore`) y las tres variables que más se desviaron de la línea base local en lenguaje claro en español.
- **Contención segura desacoplada:** la web nunca toca el firewall; el agente `midas-blocker` en el host aplica bloqueos en `< 10 s` con doble verificación local de `allowlist`, `MIDAS_SELF_IPS`, redes privadas y rangos de Cloudflare.
- **Operación comprensible:** consola en español con actualización en tiempo real vía SSE, bitácora forense inmutable (`soc-actions`) y cierre masivo de incidentes auditado.

[Volver al índice](#indice)

---

<a id="solucion-propuesta"></a>

<img src="https://img.shields.io/badge/08-SOLUCIÓN_Y_FUNCIONAMIENTO-263EC5?style=for-the-badge&labelColor=0B0D12" alt="08 Solución y funcionamiento" />

### 1. Ingesta segura (`POST /ingest/v1/events`)
- **Vector** lee en modo solo lectura `/var/log/nginx/midas/access.json` y `/var/log/auth.log`, agrupa lotes de hasta **1,000 eventos** y los envía autenticados mediante Bearer `MIDAS_INGEST_TOKEN` comparado con `timingSafeEqual`.
- El endpoint trunca URIs, User-Agent y Referer (tratando todo log como no confiable), resuelve la IP real detrás de Cloudflare (`http_cf_connecting_ip` → `http_x_forwarded_for` → `remote_addr`), inserta en lote SQL parametrizado y actualiza `lastSeen`, contadores y `status = online` en `systems`.

### 2. Motor híbrido (Reglas `R01–R08` + Isolation Forest)
- **Reglas deterministas (`src/detection/rules.ts` y `engine.ts`):** evalúa ventanas de 60 s por `IP + sistema`:
  - `R01` Fuerza bruta Auth/SSH *(auto-bloqueo)*
  - `R02` Escaneo masivo 404
  - `R03` Sondeo de rutas sensibles (`/.env`, `/.git`, `/wp-admin`)
  - `R04` Saturación HTTP / DoS
  - `R05` Inyección SQL / XSS *(auto-bloqueo)*
  - `R06` Path Traversal / RCE *(auto-bloqueo)*
  - `R07` User-Agent de escáneres ofensivos (`sqlmap`, `nikto`, `nuclei`)
  - `R08` Errores 5xx sostenidos
- **Machine Learning (`ml-worker/main.py`):** servicio Python 3.12 (`FastAPI` + `scikit-learn`) que extrae **15 features** por ventana de 60 s (`req_count`, `uniq_paths`, `ratio_4xx`, `ratio_5xx`, `ratio_404`, `mean_bytes`, `p95_request_time`, `entropy_paths`, `pct_query_strings`, `mean_uri_len`, `pct_post`, `uniq_user_agents`, `is_known_bot_ua`, `hour_sin`, `hour_cos`), ejecuta `IsolationForest(n_estimators=200, contamination='auto', random_state=42)` y reentrena semanalmente con promoción estricta (`AUC ≥ 0.85` y `F1 ≥ F1_actual - 0.02`).

### 3. Alertas, tiempo real (SSE) y bloqueo en `nftables`
- **Alertas (`src/lib/alerts.ts`):** correo HTML escapado vía Nodemailer SMTP (deduplicación de 15 min por `IP + sistema`), Webhook opcional de Slack y registro en `notifications`.
- **Tiempo real (`GET /soc-api/stream`):** canal SSE con bus en memoria (0 conexiones extra a Supabase, latencia `< 250 ms`).
- **Bloqueo (`midas-blocker` + `nftables`):** las reglas `R01`, `R05` y `R06` auto-proponen bloqueo (`aprobado`, TTL 60 min); las demás requieren propuesta de `ANALISTA_SOC` y aprobación de `ADMIN`. El servicio `systemd` aplica las IPs en la tabla atómica `inet midas` (sets `midas_block_v4` / `midas_block_v6`, puertos `80` y `443`, puerto `22` intacto).

[Volver al índice](#indice)

---

<a id="alcance"></a>

<img src="https://img.shields.io/badge/09-ALCANCE_DE_LA_IMPLEMENTACIÓN-263EC5?style=for-the-badge&labelColor=0B0D12" alt="09 Alcance de la implementación" />

| Elemento | Alcance implementado en MIDAS SIEM |
|---|---|
| **Ingesta de fuentes** | Access logs JSON de Nginx (con IP real detrás de Cloudflare) y `/var/log/auth.log` (SSH puerto 22) vía Vector. |
| **Detección híbrida** | 8 reglas deterministas (`R01–R08`) + `IsolationForest` (15 features, explicación *z-score*, reentrenamiento semanal). |
| **Consola SOC web** | 6 vistas operativas en español (Resumen, Eventos, Detecciones, Bloqueos/Allowlist, Sistemas y Usuarios) con SSE en vivo y clasificación Geo-IP/RIR. |
| **Seguridad y RBAC** | 3 roles SOC (`ADMIN`, `ANALISTA_SOC`, `AUDITOR`), `overrideAccess: false`, auditoría de inicios de sesión y bitácora inmutable `soc-actions`. |
| **Alertas y contención** | SMTP (Nodemailer, dedup 15 min), Slack Webhook y bloqueo real en kernel Linux (`midas-blocker` + `nftables`, puertos 80/443). |
| **Retención y respaldo** | Retención automática diaria en `ml-worker` (30 días normales, 90 días alertas/cerradas) y backup diario de Postgres (rotación 7 días). |

### Exclusiones explícitas
- Aplicación móvil nativa iOS / Android.
- Integración con directorios activos externos (LDAP / Active Directory).
- Correlación de dispositivos físicos de red (switches, firewalls hardware dedicados).
- Pruebas ofensivas sobre infraestructura de terceros (ataques de prueba únicamente contra servicios propios).
- Certificación formal ISO 27001 o PCI-DSS.

[Volver al índice](#indice)

---

<a id="arquitectura"></a>

<img src="https://img.shields.io/badge/10-ARQUITECTURA_DEL_SISTEMA-263EC5?style=for-the-badge&labelColor=0B0D12" alt="10 Arquitectura del sistema" />

<div align="center">

<img src="./Documentacion/DiagramaDeArquitectura/img/diagramaArquitectura.png" alt="Diagrama de arquitectura de MIDAS SIEM" width="95%">

</div>

### Presupuesto de memoria (`mem_limit` en Docker Compose / `systemd`)

| Servicio | Ubicación | Límite RAM | Responsabilidad |
|---|---|---:|---|
| **Next.js 16 + Payload 3.93.0** | Docker (`127.0.0.1:3000`) | `1.00 GB` | UI SOC, API autenticada, ingesta, motor `R01–R08`, SSE y alertas |
| **`ml-worker` (FastAPI + scikit-learn)** | Docker (red interna) | `0.90 GB` | Inferencia Isolation Forest, `/train`, reentreno semanal y retención |
| **Vector** | Docker (lectura RO logs) | `0.15 GB` | Lectura de `access.json` y `auth.log`, batching y envío autenticado |
| **`midas-blocker`** | Host Linux (`systemd`) | `0.05 GB` | Sincronización cada 5 s entre `blocks` y sets `nftables` (`80, 443`) |
| **PostgreSQL 16** | Supabase (externo)* | `0.00 GB` en VPS | Base de datos administrada UUID (ahorra `1.25 GB` en el VPS) |

<sub>*Existe perfil opcional <code>--profile local-db</code> en <code>Backend/backend/docker-compose.yml</code> para desplegar PostgreSQL 16 local (1.25 GB) dentro del tope total de 5 GB.</sub>

**[Abrir diagrama interactivo de Arquitectura](https://midasdocs.xicode.site/Documentacion/DiagramaDeArquitectura/diagramaArquitectura.html)** · [Ver carpeta](./Documentacion/DiagramaDeArquitectura/) · [Volver al índice](#indice)

---

<a id="modelo-datos"></a>

<img src="https://img.shields.io/badge/11-MODELO_DE_DATOS_Y_DICCIONARIO-263EC5?style=for-the-badge&labelColor=0B0D12" alt="11 Modelo de datos y diccionario" />

Base de datos **PostgreSQL 16** alojada en Supabase con identificadores `uuid`, migraciones versionadas en `Backend/backend/src/migrations/` e índices compuestos para consultas rápidas de series temporales (`telemetry(system_id, timestamp)`, `telemetry(ip, timestamp)`, `detections(system_id, window_start)`, `blocks(status, expires_at)`).

<div align="center">

<img src="./Documentacion/ModeloDeDatos/DiagramaMER.png" alt="Modelo Entidad-Relación de MIDAS SIEM" width="95%">

</div>

- **[Abrir Diagrama MER interactivo](https://midasdocs.xicode.site/Documentacion/ModeloDeDatos/DiagramaMER.html)**
- **[Abrir Diccionario de Datos interactivo (HTML)](https://midasdocs.xicode.site/Documentacion/ModeloDeDatos/diccionario_de_datos.html)**
- **[Descargar Diccionario de Datos (PDF)](./Documentacion/ModeloDeDatos/diccionario_de_datos.pdf)**
- **[Descargar Diccionario de Datos (Excel .xlsx)](./Documentacion/ModeloDeDatos/diccionario_de_datos.xlsx)**
- **[Consultar Script SQL del esquema (`schema.sql`)](./Documentacion/ModeloDeDatos/schema.sql)**
- [Ver carpeta del Modelo de Datos](./Documentacion/ModeloDeDatos/) · [Volver al índice](#indice)

---

<a id="gestion-planificacion"></a>

<img src="https://img.shields.io/badge/12-GESTIÓN_Y_PLANIFICACIÓN-263EC5?style=for-the-badge&labelColor=0B0D12" alt="12 Gestión y planificación" />

Flujo operativo del sistema y cronograma de ejecución de 12 semanas (**21 de septiembre al 15 de diciembre de 2026**) alineado con las etapas reales implementadas en `Backend/backend/docs/plan.md` y `CHANGELOG.md`.

<a id="workflow"></a>

### Diagrama de Workflow

Recorrido completo de un evento desde su captura en Nginx/SSH hasta la alerta al operador y el bloqueo atómico en `nftables`, incluyendo compuertas de decisión (`finalScore ≥ 0.65`, reglas de alta certeza `R01/R05/R06` vs aprobación manual RBAC).

<div align="center">

<img src="./Documentacion/Diagrama_WorkFlow/workflow.png" alt="Workflow operativo de MIDAS SIEM" width="95%">

</div>

**[Abrir diagrama interactivo de Workflow](https://midasdocs.xicode.site/Documentacion/Diagrama_WorkFlow/workflow.html)** · [Ver carpeta](./Documentacion/Diagrama_WorkFlow/)

<a id="gantt"></a>

### Diagrama de Gantt

Cronograma maestro interactivo con filtro por integrante, hitos `H1–H5` y trazabilidad directa a las Etapas 1–6 e Iteraciones 2–4 del repositorio.

<div align="center">

<img src="./Documentacion/Diagrama_Gantt/assets/Gantt.png" alt="Diagrama de Gantt de MIDAS SIEM" width="95%">

</div>

**[Abrir diagrama interactivo de Gantt](https://midasdocs.xicode.site/Documentacion/Diagrama_Gantt/)** · [Ver carpeta](./Documentacion/Diagrama_Gantt/) · [Volver al índice](#indice)

---

<a id="tecnologias"></a>

<img src="https://img.shields.io/badge/13-TECNOLOGÍAS_IMPLEMENTADAS-263EC5?style=for-the-badge&labelColor=0B0D12" alt="13 Tecnologías implementadas" />

| Tecnología | Badge | Uso real en MIDAS SIEM |
|---|:---:|---|
| **Next.js 16 + React + Tailwind 4** | <img src="https://img.shields.io/badge/Next.js-16-0B0D12?logo=nextdotjs&logoColor=white" alt="Next.js"> <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind"> | Consola SOC en español, APIs REST `/soc-api/*`, endpoint de ingesta y canal SSE. |
| **Payload CMS 3.93.0** | <img src="https://img.shields.io/badge/Payload-3.93.0-263EC5?logo=payloadcms&logoColor=white" alt="Payload"> | Modelado de 11 colecciones UUID, autenticación JWT, RBAC y migraciones Postgres. |
| **PostgreSQL 16 (Supabase)** | <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL"> <img src="https://img.shields.io/badge/Supabase-DB-3ECF8E?logo=supabase&logoColor=black" alt="Supabase"> | Persistencia administrada, índices compuestos y consultas de series temporales. |
| **Python 3.12 + FastAPI + scikit-learn** | <img src="https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white" alt="Python"> <img src="https://img.shields.io/badge/FastAPI-ML-009688?logo=fastapi&logoColor=white" alt="FastAPI"> | Servicio `ml-worker`: Isolation Forest (200 árboles, 15 features), *z-score* y retención diaria. |
| **Vector + Nginx** | <img src="https://img.shields.io/badge/Nginx-Proxy_&_JSON-009639?logo=nginx&logoColor=white" alt="Nginx"> <img src="https://img.shields.io/badge/Vector-Logs_RO-0B0D12" alt="Vector"> | Reverse proxy TLS Let's Encrypt, resolución IP Cloudflare y recolección segura de logs. |
| **nftables + systemd (`midas-blocker`)** | <img src="https://img.shields.io/badge/nftables-Firewall-C8E636?logo=linux&logoColor=black" alt="nftables"> | Bloqueo atómico de IPv4/IPv6 en puertos `80, 443` desacoplado de la aplicación web. |
| **Docker Compose + pnpm** | <img src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white" alt="Docker"> <img src="https://img.shields.io/badge/pnpm-Node_22-F69220?logo=pnpm&logoColor=white" alt="pnpm"> | Orquestación con `mem_limit`, compilación fuera del VPS y gestión de paquetes. |
| **Playwright + Node Test** | <img src="https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright&logoColor=white" alt="Playwright"> | Pruebas automatizadas unitarias (`soc.test.ts`) y de interfaz (`e2e/ui.spec.ts`). |
| **GitHub Pages + Mermaid** | <img src="https://img.shields.io/badge/GitHub_Pages-Docs-222222?logo=githubpages&logoColor=white" alt="GitHub Pages"> | Publicación interactiva del portal documental, Gantt, Workflow, Roles, MER y Canvas. |

[Volver al índice](#indice)

---

<a id="roles"></a>

<img src="https://img.shields.io/badge/14-ROLES_Y_CONTROL_DE_ACCESO_RBAC-263EC5?style=for-the-badge&labelColor=0B0D12" alt="14 Roles y control de acceso RBAC" />

El control de acceso vive en [`Backend/backend/src/access/soc.ts`](./Backend/backend/src/access/soc.ts). Todas las rutas de operador aplican `overrideAccess: false` + `user`; `overrideAccess: true` se restringe exclusivamente a ingesta y workers documentados.

<div align="center">

<img src="./Documentacion/DiagramaRolesUsuario/diagramaRoles.png" alt="Diagrama de Roles y RBAC de MIDAS SIEM" width="95%">

</div>

| Rol / Actor | Alcance operativo |
|---|---|
| **`ADMIN`** | Control total SOC: aprueba, rechaza y revierte bloqueos, administra `allowlist`, operadores (`users`, siempre ≥ 1 ADMIN activo) y `ml-models`. |
| **`ANALISTA_SOC`** | Monitoreo, triaje de detecciones (`abierta` → `reconocida` / `falso_positivo` / `cerrada`), cierre masivo, propuesta de bloqueos (tope 20/h) y notas en `soc-actions`. |
| **`AUDITOR`** | Solo lectura en todas las colecciones y vistas SOC; cualquier mutación retorna `HTTP 403`. |
| **Servicios M2M** | Vector (`MIDAS_INGEST_TOKEN`), `ml-worker` (inferencia y retención) y `midas-blocker` (`CAP_NET_ADMIN` sobre `nftables`). |

**[Abrir diagrama interactivo de Roles y Matriz RBAC](https://midasdocs.xicode.site/Documentacion/DiagramaRolesUsuario/diagramaRoles.html)** · [Ver carpeta](./Documentacion/DiagramaRolesUsuario/) · [Volver al índice](#indice)

---

<a id="secuencias"></a>

<img src="https://img.shields.io/badge/15-SECUENCIAS_UML_Y_ARQUITECTURA_FRONTEND-263EC5?style=for-the-badge&labelColor=0B0D12" alt="15 Secuencias UML y arquitectura frontend" />

### Arquitectura técnica de componentes (`src/App.tsx` y `src/components/`)

<div align="center">

<img src="./Frontend/img/arquitectura-frontend.png" alt="Arquitectura de componentes Frontend de MIDAS SIEM" width="95%">

</div>

**[Abrir diagrama interactivo de Arquitectura Frontend](https://midasdocs.xicode.site/Frontend/img/arquitectura-frontend.html)**

### Diagramas de secuencia UML (Mermaid · SVG · PNG)

| Flujo | Descripción | Archivos |
|---|---|---|
| **01 · Login y sesión SSE** | Autenticación JWT (`POST /soc-api/session`), auditoría `lastAccessLabel` y apertura de `GET /soc-api/stream` | [PNG](./Frontend/Web/diagrama_de_secuencia/png/01-login-sesion.png) · [SVG](./Frontend/Web/diagrama_de_secuencia/svg/01-login-sesion.svg) · [MMD](./Frontend/Web/diagrama_de_secuencia/mermaid/01-login-sesion.mmd) |
| **02 · Ingesta de eventos** | Nginx/auth.log → Vector → `POST /ingest/v1/events` → SQL por lotes + `systems` + SSE | [PNG](./Frontend/Web/diagrama_de_secuencia/png/02-ingesta-eventos.png) · [SVG](./Frontend/Web/diagrama_de_secuencia/svg/02-ingesta-eventos.svg) · [MMD](./Frontend/Web/diagrama_de_secuencia/mermaid/02-ingesta-eventos.mmd) |
| **03 · Detección híbrida** | Motor `R01–R08` (`engine.ts`) + `ml-worker` (`IsolationForest` + *z-score*) + alertas SMTP/Slack | [PNG](./Frontend/Web/diagrama_de_secuencia/png/03-deteccion-hibrida.png) · [SVG](./Frontend/Web/diagrama_de_secuencia/svg/03-deteccion-hibrida.svg) · [MMD](./Frontend/Web/diagrama_de_secuencia/mermaid/03-deteccion-hibrida.mmd) |
| **04 · Aprobación y bloqueo** | `ANALISTA_SOC` propone → `ADMIN` aprueba → `midas-blocker` → `nftables` (`80/443`) | [PNG](./Frontend/Web/diagrama_de_secuencia/png/04-aprobacion-bloqueo.png) · [SVG](./Frontend/Web/diagrama_de_secuencia/svg/04-aprobacion-bloqueo.svg) · [MMD](./Frontend/Web/diagrama_de_secuencia/mermaid/04-aprobacion-bloqueo.mmd) |

<div align="center">

<img src="./Frontend/Web/diagrama_de_secuencia/png/04-aprobacion-bloqueo.png" alt="Diagrama de secuencia de aprobación y bloqueo en nftables" width="88%">

</div>

[Ver carpeta de Diagramas de Secuencia](./Frontend/Web/diagrama_de_secuencia/) · [Ver Bitácora de Prompts IA](./Frontend/Prompts/) · [Volver al índice](#indice)

---

<a id="productos"></a>

<img src="https://img.shields.io/badge/16-PRODUCTOS_Y_DISEÑO_DE_INTERFACES-263EC5?style=for-the-badge&labelColor=0B0D12" alt="16 Productos y diseño de interfaces" />

<a id="diagrama-general"></a>

### Diagrama General de Pantallas

El visor reúne las pantallas principales y sus subpantallas por etapa y secuencia, permitiendo abrir las capturas para recorrerlas de forma interactiva.

<div align="center">

![Diagrama general de pantallas de MIDAS SIEM](./Frontend/Web/Diagrama_general_pantallas.png)

</div>

**[Abrir visor interactivo](https://yhoscore.github.io/index_midas/)** · [Ver carpeta de Frontend Web](./Frontend/Web/)

<a id="sketches"></a>

### Sketches de la aplicación

Los sketches muestran la organización inicial de las pantallas antes de definir el diseño visual final.

<div align="center">

![Sketches de la aplicación MIDAS SIEM](./Frontend/Web/sketches_aplicacion.png)

</div>

[Ver carpeta de Sketches](./Frontend/Web/sketches/)

<a id="wireframes"></a>

### Wireframes de la aplicación

Los wireframes resumen la jerarquía visual y la distribución de controles e información en las pantallas.

<div align="center">

![Wireframes de la aplicación MIDAS SIEM](./Frontend/Web/wireframes_de_la_aplicacion.png)

</div>

[Ver carpeta de Wireframes](./Frontend/Web/wireframes/)

<a id="figma"></a>

### Diseño y Prototipo en Figma

El prototipo interactivo visual de **MIDAS SIEM** está publicado en Figma Site y sirve como referencia de diseño para los estados operativos del semáforo, telemetría y gestión de incidentes.

**[Abrir Prototipo Interactivo en Figma](https://vector-ease-59978987.figma.site)** · [Ver Mockups y Prototipos](./Frontend/Web/mokups_prototipos/) · [Ver vistas Figma](./Frontend/Web/figma/) · [Volver al índice](#indice)

---

<a id="business-model-canvas"></a>

<img src="https://img.shields.io/badge/17-BUSINESS_MODEL_CANVAS-263EC5?style=for-the-badge&labelColor=0B0D12" alt="17 Business Model Canvas" />

El proyecto integra un **Business Model Canvas interactivo** de 9 bloques que articula la propuesta de valor, infraestructura abierta, relación operativa y sostenibilidad de MIDAS SIEM:

1. **Socios clave** — UTXJ, Supabase, Cloudflare, Let's Encrypt y ecosistema open-source.
2. **Actividades clave** — Ingesta continua, detección híbrida (`R01–R08` + Isolation Forest), reentrenamiento semanal y contención `nftables`.
3. **Recursos clave** — Pipeline ML reproducible, agente `midas-blocker` y célula XICODE.
4. **Propuesta de valor** — SIEM/IDS ligero (`≤ 5 GB RAM`), transparente, en español y sin licencias propietarias.
5. **Relación con clientes** — Autoservicio guiado, alertas SMTP/Slack deduplicadas y gobernanza RBAC.
6. **Canales** — Consola HTTPS (`midas.xicode.site`), repositorio GitHub, SMTP y Slack.
7. **Segmentos de clientes** — PyMEs mexicanas, instituciones educativas (UTXJ) y administradores de VPS.
8. **Estructura de costos** — Operación acotada sin licenciamiento perpetuo y cómputo ligero sin GPU dedicada.
9. **Retorno y fuentes de valor** — Sustitución de licencias comerciales, automatización de auditoría manual y valor social institucional.

<div align="center">

<img src="./Documentacion/ModelBusinesCanvas/bmc.png" alt="Vista previa del Business Model Canvas de MIDAS SIEM" width="95%">

</div>

**[Abrir Business Model Canvas interactivo](https://midasdocs.xicode.site/Documentacion/ModelBusinesCanvas/)** · [Ver carpeta](./Documentacion/ModelBusinesCanvas/) · [Volver al índice](#indice)

---

<a id="evaluacion"></a>

<img src="https://img.shields.io/badge/18-EVALUACIÓN_DEL_PROYECTO-263EC5?style=for-the-badge&labelColor=0B0D12" alt="18 Evaluación del proyecto" />

| Dimensión evaluada | Herramienta / Evidencia | Resultado verificado |
|---|---|---|
| **Modelo Isolation Forest (`ml-worker`)** | Evaluación sobre ventanas de 60 s (`Backend/backend/docs/ml-evaluacion.md`) | **`AUC = 0.9642`** · **`F1 = 0.9372`** · 15 features · explicación top-3 *z-score* |
| **Pruebas unitarias de seguridad** | `pnpm test` (`Backend/backend/tests/soc.test.ts`) | RBAC por rol (`ADMIN`/`ANALISTA_SOC`/`AUDITOR`), `ip-guard.ts` y reglas `R01–R08` |
| **Pruebas E2E de interfaz web** | `pnpm test:e2e` (`Backend/backend/e2e/ui.spec.ts` · Playwright) | 5 casos verificados (login limpio, rechazo inválido, navegación completa, umbrales, cierre de sesión) |
| **Tiempo real y contención** | SSE `/soc-api/stream` y `midas-blocker` | Latencia SSE **`< 250 ms`** · aplicación de bloqueo en `nftables` **`< 10 s`** |
| **Consumo en producción** | VPS `148.113.247.81` (`https://midas.xicode.site`) | App Next.js **`65.7 MiB`** en reposo · presupuesto global **`≤ 5.0 GB`** |

[Volver al índice](#indice)

---

<a id="ods-9"></a>

<img src="https://img.shields.io/badge/19-ODS_9_INDUSTRIA_INNOVACIÓN_E_INFRAESTRUCTURA-263EC5?style=for-the-badge&labelColor=0B0D12" alt="19 ODS 9" />

**MIDAS SIEM** se alinea con el **Objetivo de Desarrollo Sostenible 9 (Industria, innovación e infraestructura)** de las Naciones Unidas al construir infraestructura digital resiliente, auditable y de acceso abierto para organizaciones con recursos limitados:

- **Infraestructura resiliente y sostenible:** protege servicios web y plataformas locales mediante cómputo ligero (`≤ 5 GB RAM`, sin GPU dedicada) y políticas de retención selectiva que minimizan el consumo energético y de almacenamiento.
- **Innovación abierta y soberanía tecnológica:** reemplaza cajas negras propietarias por un pipeline transparente de aprendizaje automático reproducible y código abierto verificable.

**[Consultar ODS 9 — Naciones Unidas](https://www.un.org/sustainabledevelopment/es/infrastructure/)** · [Volver al índice](#indice)

---

<a id="estado"></a>

<img src="https://img.shields.io/badge/20-ESTADO_DEL_PROYECTO_Y_DESPLIEGUE-263EC5?style=for-the-badge&labelColor=0B0D12" alt="20 Estado del proyecto y despliegue" />

**Estado actual:** **Operativo en producción** en `midas.xicode.site` (landing page de la empresa: `xicode.site`). Todas las etapas del plan técnico (**Etapas 1–6**, **Etapa F** e **Iteraciones 2–4**) se encuentran implementadas, verificadas con `pnpm typecheck` + `pnpm build` + pruebas automatizadas y registradas en [`Backend/backend/docs/CHANGELOG.md`](./Backend/backend/docs/CHANGELOG.md).

### Credenciales de acceso (demo / `seed.ts`)

| Rol | Correo | Contraseña | Permisos |
|---|---|---|---|
| **AUDITOR** | `admin+auditor@midas.local` | `AdminPassword123!` | Solo lectura en todas las vistas SOC |
| **ANALISTA_SOC** | `admin+analista@midas.local` | `AdminPassword123!` | Triaje de incidentes y propuesta de bloqueos |
| **ADMIN** | `admin@midas.local` | `AdminPassword123!` | Control total SOC, aprobación de bloqueos y Allowlist |

<sub>Nota: credenciales generadas por <code>Backend/backend/scripts/seed.ts</code> para entorno de evaluación/demo.</sub>

### Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| [`Backend/backend/`](./Backend/backend/) | Aplicación Next.js 16 + Payload 3.93.0, `ml-worker/`, `deploy/` (Nginx, Vector, `midas-blocker`), migraciones, tests y documentación operativa |
| [`Documentacion/`](./Documentacion/) | Portal interactivo (`index.html`), Arquitectura, Roles RBAC, Workflow, Gantt, Business Model Canvas y Modelo de Datos (MER, PDF, XLSX, SQL) |
| [`Frontend/`](./Frontend/) | Arquitectura Frontend, diagramas de secuencia UML, prompts IA, visor interactivo, sketches, wireframes y mockups |
| [`Logos/`](./Logos/) | Logotipos de MIDAS y XICODE (`Logos/xicode/`), `Paleta_Colores.png` y `Roles_Proyecto.png` |

### Comandos principales (desde `Backend/backend/`)

```bash
pnpm install
pnpm dev              # Entorno de desarrollo (localhost:3000)
pnpm typecheck        # Verificación estricta de TypeScript
pnpm build            # Compilación de producción (ejecutar fuera del VPS)
pnpm test             # Pruebas unitarias (RBAC, ip-guard, R01–R08)
pnpm test:e2e         # Pruebas E2E de interfaz con Playwright
```

**Guías operativas:** [README técnico](./Backend/backend/README.md) · [Plan por etapas](./Backend/backend/docs/plan.md) · [Despliegue en VPS](./Backend/backend/docs/despliegue.md) · [Agregar nuevo proyecto](./Backend/backend/docs/agregar-proyecto.md) · [Evaluación ML](./Backend/backend/docs/ml-evaluacion.md) · [Runbook operativo](./Backend/backend/docs/runbook.md)

[Volver al índice](#indice)

---

<a id="equipo"></a>

<img src="https://img.shields.io/badge/21-INTEGRANTES_DEL_EQUIPO-0B0D12?style=for-the-badge&labelColor=C8E636" alt="21 Integrantes del equipo" />

<div align="center">

<img src="./Logos/Roles_Proyecto.png" alt="Equipo de Desarrollo XICODE — MIDAS SIEM" width="92%">

</div>

| Integrante | Rol técnico | Rol ágil | GitHub |
|---|---|---|---|
| **Uriel Leonardo González Hernández** | Data & Cloud Engineer | Scrum Master | [@LeoGonz18](https://github.com/LeoGonz18) |
| **Jorge Olaf García Quiroga** | Machine Learning Engineer | Development Team | [@JorgeGQ](https://github.com/JorgeGQ) |
| **Yazmin Ariana Esquivel Márquez** | Backend & Integrations | Product Owner | [@yazmin0608](https://github.com/yazmin0608) |
| **Ingrid Natalia Martínez Carrasco** | Frontend / UI Designer | Development Team | [@NataliaMtz123](https://github.com/NataliaMtz123) |
| **Yhostin Manuel Ramírez González** | Frontend Developer | Development Team | [@YhosCore](https://github.com/YhosCore) |
| **Cristopher Joseph Escamilla Vargas** | Cybersecurity Analyst | Red Team | [@CJEscamilla](https://github.com/CJEscamilla) |

Proyecto desarrollado por **Uriel Leonardo González Hernández**, **Jorge Olaf García Quiroga**, **Yazmin Ariana Esquivel Márquez**, **Ingrid Natalia Martínez Carrasco**, **Yhostin Manuel Ramírez González** y **Cristopher Joseph Escamilla Vargas**, integrantes de **XICODE** y estudiantes de **7.° cuatrimestre** del programa educativo **Ingeniería en Tecnologías de la Información e Innovación Digital**.

- **Organización desarrolladora:** XICODE
- **Institución:** Universidad Tecnológica de Xicotepec de Juárez (UTXJ)
- **Programa educativo:** Ingeniería en Tecnologías de la Información e Innovación Digital — 7.° cuatrimestre
- **Docente evaluador:** Marco Antonio Ramírez Hernández ([@MTI-MarcoRH](https://github.com/MTI-MarcoRH))

[Volver al índice](#indice)

---

<div align="center">

### MIDAS SIEM
**MONITOR INTELIGENTE DE DEFENSA Y ANÁLISIS DE SISTEMAS**

<sub>Desarrollado por **XICODE** · Detección transparente, respuesta auditable y contención perimetral controlada</sub>

<br>

<sub>Next.js 16 · Payload 3.93.0 · PostgreSQL 16 · Isolation Forest · nftables</sub>

<br>

<sub>Universidad Tecnológica de Xicotepec de Juárez (UTXJ) — Ingeniería en Tecnologías de la Información e Innovación Digital (7.° cuatrimestre)</sub>

<br>

<sub>© 2026 XICODE</sub>

</div>
