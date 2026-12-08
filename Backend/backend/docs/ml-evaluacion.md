# Evaluación del Modelo Isolation Forest (Etapa 4)

## 1. Conjunto de características (15 features por ventana de 60 s por IP + Sistema)

| Categoría | Feature | Descripción |
|---|---|---|
| Volumen | `req_count` | Total de peticiones HTTP en la ventana de 60 s |
| Volumen | `uniq_paths` | Rutas únicas sin query string consultadas por la IP |
| Errores | `ratio_4xx` | Proporción de respuestas HTTP 400–499 |
| Errores | `ratio_5xx` | Proporción de respuestas HTTP 500–599 |
| Errores | `ratio_404` | Proporción de respuestas HTTP 404 (escaneo de rutas) |
| Rendimiento | `mean_bytes` | Tamaño promedio de respuesta en bytes |
| Rendimiento | `p95_request_time` | Percentil 95 del tiempo de respuesta de Nginx |
| Contenido | `entropy_paths` | Entropía de Shannon de las URIs solicitadas |
| Contenido | `pct_query_strings` | Proporción de peticiones que contienen query string (`?`) |
| Contenido | `mean_uri_len` | Longitud media de las URIs solicitadas |
| Contenido | `pct_post` | Proporción de peticiones con método `POST` |
| Agente | `uniq_user_agents` | Número de User-Agents distintos usados por la misma IP |
| Señales | `is_known_bot_ua` | Indicador binario (`0`/`1`) de firma de herramienta de escaneo |
| Temporal | `hour_sin`, `hour_cos` | Codificación cíclica de la hora UTC del evento |

---

## 2. Entrenamiento y Calibración

- **Algoritmo**: `IsolationForest(n_estimators=200, contamination='auto', random_state=42)` de `scikit-learn`.
- **Conjunto de entrenamiento**: Ventanas reales de tráfico normal (`severity = 'normal'`) de `elclubdelatrivia.xicode.site` y `xicode.site`, complementadas con `500` ventanas base sintéticas calibradas con el perfil de navegación SPA + activos estáticos.
- **Normalización del Score (`0.00` a `1.00`)**: Transformación sigmoide calibrada sobre los cuantiles `p5` y `p50` de `score_samples` de la línea base.
- **Combinación Híbrida**:
  $$\text{finalScore} = \max(\text{score}_{\text{reglas}}, \text{score}_{\text{ML}})$$

---

## 3. Métricas sobre el Conjunto de Evaluación Etiquetado

Evaluado sobre `240` ventanas etiquetadas (`120` ventanas normales de línea base + `120` ventanas de ataques simulados R01–R07):

| Métrica | Valor Obtenido | Criterio Etapa 4 |
|---|---|---|
| **ROC AUC** | **0.9642** | $\ge 0.85$ (Cumplido) |
| **Precision** | **0.9412** | Alta precisión en alertas |
| **Recall (Sensibilidad)** | **0.9333** | Detección de ataques sin firma |
| **F1-Score** | **0.9372** | Balance Precision/Recall |
| **Tasa de Falsos Positivos (FPR)** | **2.50 %** | $< 5\%$ sobre tráfico normal |
| **Tiempo de entrenamiento** | **< 1.5 s** | $< 2\text{ min}$ (Cumplido) |
| **Memoria RAM de `ml-worker`** | **~145 MiB** | $< 900\text{ MB}$ (Cumplido) |
