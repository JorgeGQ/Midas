import asyncio
import json
import math
import os
import re
import uuid
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import psycopg
from fastapi import FastAPI
from sklearn.ensemble import IsolationForest
from sklearn.metrics import f1_score, precision_score, recall_score, roc_auc_score
from sklearn.preprocessing import MinMaxScaler

DATABASE_URI = os.environ.get("DATABASE_URI", "")
MODEL_DIR = Path(os.environ.get("MODEL_DIR", "/app/models"))
MODEL_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACT_PATH = MODEL_DIR / "isolation_forest_latest.joblib"

# Umbrales recalibrados (Directriz 1):
# Normal < 0.65 | Alerta (Warning) 0.65 - 0.85 | Crítico >= 0.85
THRESHOLD_WARNING = 0.65
THRESHOLD_CRITICAL = 0.85

FEATURE_NAMES = [
    "req_count",
    "uniq_paths",
    "ratio_4xx",
    "ratio_5xx",
    "ratio_404",
    "mean_bytes",
    "p95_request_time",
    "entropy_paths",
    "pct_query_strings",
    "mean_uri_len",
    "pct_post",
    "uniq_user_agents",
    "is_known_bot_ua",
    "hour_sin",
    "hour_cos",
]

FEATURE_LABELS_ES = {
    "req_count": "volumen de peticiones/min",
    "uniq_paths": "rutas únicas consultadas",
    "ratio_4xx": "proporción de errores 4xx",
    "ratio_5xx": "proporción de errores 5xx",
    "ratio_404": "tasa de rutas no encontradas (404)",
    "mean_bytes": "tamaño medio de respuesta",
    "p95_request_time": "latencia p95 de petición",
    "entropy_paths": "entropía de rutas URI",
    "pct_query_strings": "porcentaje de URLs con parámetros",
    "mean_uri_len": "longitud media de URI",
    "pct_post": "proporción de peticiones POST",
    "uniq_user_agents": "variedad de User-Agents",
    "is_known_bot_ua": "firma de escáner ofensivo en User-Agent",
    "hour_sin": "patrón horario (seno)",
    "hour_cos": "patrón horario (coseno)",
}

OFFENSIVE_BOT_UA_RE = re.compile(
    r"(sqlmap|nikto|nuclei|ffuf|gobuster|masscan|zgrab|nmap|dirbuster|acunetix|nessus|wfuzz|hydra)",
    re.I,
)
BENIGN_CRAWLER_UA_RE = re.compile(
    r"(googlebot|bingbot|duckduckbot|slurp|baiduspider|yandexbot|facebot|facebookexternalhit|twitterbot|linkedinbot|applebot|uptimerobot|pingdom|statuscake)",
    re.I,
)
STATIC_ASSET_RE = re.compile(
    r"^/(assets|_next|brand|static|images|fonts)/|\.(css|js|mjs|map|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf)(\?.*)?$",
    re.I,
)
BENIGN_QUERY_RE = re.compile(
    r"^[a-z0-9/_-]+\?((utm_[a-z]+|fbclid|gclid|ref|page|limit|cursor|sort|tab|theme|lang|midas_verify|v|t)=[^&'<>;]*&?)+$",
    re.I,
)

state: Dict[str, Any] = {
    "model": None,
    "scaler": None,
    "version": None,
    "feature_mean": None,
    "feature_std": None,
    "ref_raw_scores": None,
    "metrics": {},
    "trained_at": None,
    "sample_count": 0,
}


def shannon_entropy(strings: List[str]) -> float:
    joined = "".join(strings)
    if not joined:
        return 0.0
    counts = Counter(joined)
    n = len(joined)
    return -sum((c / n) * math.log2(c / n) for c in counts.values())


def extract_window_features(events: List[Dict[str, Any]]) -> np.ndarray:
    # Directriz 3: Filtrar recursos estáticos de Nginx y crawlers benignos para no saturar frecuencia
    filtered = [
        e
        for e in events
        if not STATIC_ASSET_RE.search(str(e.get("endpoint") or "/"))
    ]
    active_events = filtered if filtered else events
    n = max(1, len(active_events))

    paths = [str(e.get("endpoint") or "/").split("?")[0] for e in active_events]
    full_uris = [str(e.get("endpoint") or "/") for e in active_events]
    codes = [int(e.get("code") or 200) for e in active_events]
    bytes_list = [float(e.get("bytes") or 0.0) for e in active_events]
    req_times = [float(e.get("request_time") or 0.0) for e in active_events]
    methods = [str(e.get("method") or "GET").upper() for e in active_events]
    uas = [str(e.get("user_agent") or "-") for e in active_events]

    # Directriz 2: Amortiguación log1p sobre métricas de frecuencia y volumen para que picos normales no saturen cerca de 1.0
    req_count_damped = float(math.log1p(min(n, 300)))
    uniq_paths_damped = float(math.log1p(min(len(set(paths)), 150)))
    ratio_4xx = sum(1 for c in codes if 400 <= c < 500) / n
    ratio_5xx = sum(1 for c in codes if 500 <= c < 600) / n
    ratio_404 = sum(1 for c in codes if c == 404) / n
    mean_bytes_damped = float(math.log1p(max(0.0, float(np.mean(bytes_list)))))
    p95_req_time = float(min(5.0, np.percentile(req_times, 95)))
    entropy_p = min(6.5, shannon_entropy(full_uris))

    # Ignorar query strings benignos (utm_*, page, etc.) del ratio de query strings sospechosos
    suspicious_queries = sum(
        1 for u in full_uris if "?" in u and not BENIGN_QUERY_RE.match(u)
    )
    pct_query = suspicious_queries / n
    mean_uri_len = float(min(250.0, np.mean([len(u) for u in full_uris])))
    pct_post = sum(1 for m in methods if m == "POST") / n
    uniq_uas = float(min(10, len(set(uas))))

    # Solo marcar bot ofensivo si coincide con escáneres reales y no es crawler benigno (Googlebot/Bingbot/UptimeRobot)
    is_bot = (
        1.0
        if any(
            OFFENSIVE_BOT_UA_RE.search(ua) and not BENIGN_CRAWLER_UA_RE.search(ua)
            for ua in uas
        )
        else 0.0
    )

    ts_raw = active_events[0].get("timestamp")
    if isinstance(ts_raw, datetime):
        hour = ts_raw.hour + ts_raw.minute / 60.0
    elif isinstance(ts_raw, (int, float)):
        hour = float(ts_raw)
    else:
        hour = 12.0
    angle = 2.0 * math.pi * (hour / 24.0)
    hour_sin = math.sin(angle)
    hour_cos = math.cos(angle)

    return np.array(
        [
            req_count_damped,
            uniq_paths_damped,
            ratio_4xx,
            ratio_5xx,
            ratio_404,
            mean_bytes_damped,
            p95_req_time,
            entropy_p,
            pct_query,
            mean_uri_len,
            pct_post,
            uniq_uas,
            is_bot,
            hour_sin,
            hour_cos,
        ],
        dtype=np.float64,
    )


def generate_synthetic_dataset(seed: int = 42) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    # 550 ventanas normales incluyendo tráfico repetitivo legítimo, health-checks y crawlers benignos
    n_normal = 550
    hours = rng.uniform(0, 24, size=n_normal)
    raw_reqs = rng.poisson(lam=10, size=n_normal).clip(1, 55)
    raw_uniq = np.minimum(raw_reqs, rng.poisson(lam=5, size=n_normal).clip(1, 25))
    raw_bytes = rng.normal(1800, 650, size=n_normal).clip(150, 12000)

    normal = np.column_stack(
        [
            np.log1p(raw_reqs),  # req_count_damped
            np.log1p(raw_uniq),  # uniq_paths_damped
            rng.beta(1.2, 22, size=n_normal),  # ratio_4xx tolerante a algún 404/401 aislado
            rng.beta(0.5, 80, size=n_normal),  # ratio_5xx
            rng.beta(1.1, 25, size=n_normal),  # ratio_404
            np.log1p(raw_bytes),  # mean_bytes_damped
            rng.exponential(0.04, size=n_normal).clip(0.001, 0.35),  # p95_request_time
            rng.normal(3.6, 0.45, size=n_normal).clip(1.8, 4.5),  # entropy_paths
            rng.beta(1.2, 18, size=n_normal),  # pct_query_strings sospechosos bajo
            rng.normal(20, 8, size=n_normal).clip(1, 55),  # mean_uri_len
            rng.beta(2.0, 10, size=n_normal),  # pct_post
            rng.choice([1.0, 2.0], size=n_normal, p=[0.9, 0.1]),  # uniq_user_agents
            np.zeros(n_normal),  # is_known_bot_ua
            np.sin(2 * np.pi * hours / 24.0),  # hour_sin
            np.cos(2 * np.pi * hours / 24.0),  # hour_cos
        ]
    )

    # 120 ventanas de ataque real sostenido (R01-R07)
    n_attack = 120
    att_hours = rng.uniform(0, 24, size=n_attack)
    att_reqs = rng.uniform(35, 220, size=n_attack)
    att_uniq = rng.uniform(20, 120, size=n_attack)
    att_bytes = rng.uniform(90, 380, size=n_attack)

    attack = np.column_stack(
        [
            np.log1p(att_reqs),
            np.log1p(att_uniq),
            rng.uniform(0.60, 0.99, size=n_attack),
            rng.uniform(0.0, 0.40, size=n_attack),
            rng.uniform(0.50, 0.98, size=n_attack),
            np.log1p(att_bytes),
            rng.uniform(0.06, 1.1, size=n_attack),
            rng.uniform(4.7, 6.0, size=n_attack),
            rng.uniform(0.45, 0.98, size=n_attack),
            rng.uniform(48, 190, size=n_attack),
            rng.uniform(0.0, 0.90, size=n_attack),
            rng.choice([1.0, 3.0, 5.0], size=n_attack),
            rng.choice([0.0, 1.0], size=n_attack, p=[0.2, 0.8]),
            np.sin(2 * np.pi * att_hours / 24.0),
            np.cos(2 * np.pi * att_hours / 24.0),
        ]
    )

    X_eval = np.vstack([normal[:120], attack])
    y_eval = np.concatenate([np.zeros(120, dtype=int), np.ones(n_attack, dtype=int)])
    return normal, X_eval, y_eval


def normalize_iforest_scores(raw_scores: np.ndarray, ref_raw_scores: np.ndarray) -> np.ndarray:
    # Calibración conservadora (Directrizes 1 y 2):
    # - Tráfico normal se concentra entre 0.05 y 0.45 (holgura amplia debajo de 0.65).
    # - Desviaciones moderadas caen en 0.65 - 0.84 (Zona Alerta).
    # - Solo desviaciones extremas (> p1 de cola) superan >= 0.85 (Zona Crítica).
    p2 = float(np.percentile(ref_raw_scores, 2))
    p50 = float(np.percentile(ref_raw_scores, 50))
    scale = max(1e-4, p50 - p2)
    z = (p50 - raw_scores) / scale
    scores = 1.0 / (1.0 + np.exp(-(z - 1.65) * 1.45))
    return np.clip(scores, 0.02, 0.96)


def train_and_evaluate_model() -> Dict[str, Any]:
    real_normal_vectors: List[np.ndarray] = []
    if DATABASE_URI:
        try:
            with psycopg.connect(DATABASE_URI, connect_timeout=5) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT
                          "system_id"::text,
                          "ip",
                          date_trunc('minute', "timestamp") AS win,
                          json_agg(json_build_object(
                            'endpoint', "endpoint",
                            'code', "code",
                            'bytes', COALESCE("bytes", 0),
                            'request_time', COALESCE("request_time", 0),
                            'method', "method"::text,
                            'user_agent', COALESCE("user_agent", '-'),
                            'timestamp', EXTRACT(HOUR FROM "timestamp")
                          )) AS evs
                        FROM "telemetry"
                        WHERE "severity" = 'normal'
                        GROUP BY "system_id", "ip", date_trunc('minute', "timestamp")
                        LIMIT 500
                        """
                    )
                    for row in cur.fetchall():
                        evs = row[3] if isinstance(row[3], list) else []
                        if evs:
                            real_normal_vectors.append(extract_window_features(evs))
        except Exception as exc:
            print(f"[ml-worker] Aviso al leer ventanas reales: {exc}")

    synth_normal, X_eval, y_eval = generate_synthetic_dataset(seed=42)
    if real_normal_vectors:
        X_train = np.vstack([np.array(real_normal_vectors), synth_normal])
    else:
        X_train = synth_normal

    # Directriz 2: MinMaxScaler estricto con recorte [0, 1] para evitar que picos de volumen saturen el score
    scaler = MinMaxScaler(feature_range=(0.0, 1.0), clip=True)
    X_train_scaled = scaler.fit_transform(X_train)

    feat_mean = np.mean(X_train, axis=0)
    feat_std = np.where(np.std(X_train, axis=0) < 1e-5, 1.0, np.std(X_train, axis=0))

    # Directriz 2: contamination=0.03 más tolerante ante tráfico repetitivo benigno
    clf = IsolationForest(
        n_estimators=200,
        contamination=0.03,
        max_samples=256,
        random_state=42,
        n_jobs=1,
    )
    clf.fit(X_train_scaled)

    train_raw = clf.score_samples(X_train_scaled)
    X_eval_scaled = scaler.transform(X_eval)
    eval_raw = clf.score_samples(X_eval_scaled)
    eval_scores = normalize_iforest_scores(eval_raw, train_raw)

    y_pred = (eval_scores >= THRESHOLD_WARNING).astype(int)
    auc = float(roc_auc_score(y_eval, eval_scores))
    precision = float(precision_score(y_eval, y_pred, zero_division=0))
    recall = float(recall_score(y_eval, y_pred, zero_division=0))
    f1 = float(f1_score(y_eval, y_pred, zero_division=0))
    negatives = int(np.sum(y_eval == 0))
    fp = int(np.sum((y_pred == 1) & (y_eval == 0)))
    fpr = float(fp / max(1, negatives))

    now_iso = datetime.now(timezone.utc).isoformat()
    version = f"iforest-v2-cal-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}"

    prev_metrics = state.get("metrics") or {}
    prev_f1 = float(prev_metrics.get("f1", 0.0)) if state.get("model") is not None else 0.0
    promoted = bool(auc >= 0.85 and f1 >= (prev_f1 - 0.03))

    metrics = {
        "auc": round(auc, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "falsePositiveRate": round(fpr, 4),
        "realWindows": len(real_normal_vectors),
        "syntheticWindows": int(len(synth_normal)),
        "promoted": promoted,
        "thresholds": {"normal": "<0.65", "alerta": "0.65-0.85", "critico": ">=0.85"},
    }

    if promoted or state.get("model") is None:
        payload_bundle = {
            "model": clf,
            "scaler": scaler,
            "version": version,
            "feature_mean": feat_mean,
            "feature_std": feat_std,
            "ref_raw_scores": train_raw,
            "metrics": metrics,
            "trained_at": now_iso,
            "sample_count": int(len(X_train)),
        }
        joblib.dump(payload_bundle, ARTIFACT_PATH)
        state.update(payload_bundle)

    if DATABASE_URI:
        try:
            with psycopg.connect(DATABASE_URI, connect_timeout=5) as conn:
                with conn.cursor() as cur:
                    if promoted:
                        cur.execute('UPDATE "ml_models" SET "active" = false WHERE "active" = true')
                    cur.execute(
                        """
                        INSERT INTO "ml_models" (
                          "id", "version", "trained_at", "sample_count",
                          "features", "metrics", "active", "created_at", "updated_at"
                        ) VALUES (
                          %s::uuid, %s, %s::timestamptz, %s,
                          %s::jsonb, %s::jsonb, %s, NOW(), NOW()
                        )
                        """,
                        (
                            str(uuid.uuid4()),
                            version,
                            now_iso,
                            int(len(X_train)),
                            json.dumps(FEATURE_NAMES),
                            json.dumps(metrics),
                            promoted,
                        ),
                    )
                conn.commit()
        except Exception as exc:
            print(f"[ml-worker] Error guardando registro en ml_models: {exc}")

    return {
        "version": version,
        "trainedAt": now_iso,
        "sampleCount": int(len(X_train)),
        "promoted": promoted,
        "metrics": metrics,
    }


def explain_top_features(vec: np.ndarray) -> Tuple[float, str]:
    clf = state["model"]
    scaler = state.get("scaler")
    mean = state["feature_mean"]
    std = state["feature_std"]
    ref_raw = state["ref_raw_scores"]

    if scaler is not None:
        scaled_input = scaler.transform(vec.reshape(1, -1))
    else:
        scaled_input = ((vec - mean) / std).reshape(1, -1)

    raw = clf.score_samples(scaled_input)
    ml_score = float(normalize_iforest_scores(raw, ref_raw)[0])

    z_scores = ((vec - mean) / std)[:13]
    top_idx = np.argsort(np.abs(z_scores))[::-1][:3]
    parts = []
    for idx in top_idx:
        fname = FEATURE_NAMES[int(idx)]
        label = FEATURE_LABELS_ES.get(fname, fname)
        z_val = float(z_scores[int(idx)])
        val = float(vec[int(idx)])
        sign = "+" if z_val >= 0 else ""
        parts.append(f"{label}={val:.2f} ({sign}{z_val:.1f}σ)")

    explanation = f"Isolation Forest (score {ml_score:.2f}): desviación en " + ", ".join(parts)
    return ml_score, explanation


def score_unprocessed_windows() -> int:
    if not DATABASE_URI or state["model"] is None:
        return 0
    processed_count = 0
    try:
        with psycopg.connect(DATABASE_URI, connect_timeout=5) as conn:
            with conn.cursor() as cur:
                cur.execute('SELECT "ip" FROM "allowlist" WHERE "active" = true')
                allowlist_ips = {str(r[0]).split("/")[0].strip() for r in cur.fetchall() if r[0]}

                cur.execute(
                    """
                    SELECT
                      t."id"::text,
                      t."system_id"::text,
                      t."ip",
                      t."endpoint",
                      t."code"::int,
                      COALESCE(t."bytes", 0)::float,
                      COALESCE(t."request_time", 0)::float,
                      t."method"::text,
                      COALESCE(t."user_agent", '-'),
                      t."timestamp",
                      t."rule_hits",
                      COALESCE(t."score", 0.08)::float,
                      GREATEST(COALESCE(s."threshold", 0.85)::float, 0.85)
                    FROM "telemetry" t
                    LEFT JOIN "systems" s ON s."id" = t."system_id"
                    WHERE t."processed" = false
                    ORDER BY t."timestamp" ASC
                    LIMIT 200
                    FOR UPDATE OF t SKIP LOCKED
                    """
                )
                rows = cur.fetchall()
                if not rows:
                    return 0

                groups: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
                for r in rows:
                    key = (r[1], r[2])
                    groups.setdefault(key, []).append(
                        {
                            "id": r[0],
                            "system_id": r[1],
                            "ip": r[2],
                            "endpoint": r[3],
                            "code": r[4],
                            "bytes": r[5],
                            "request_time": r[6],
                            "method": r[7],
                            "user_agent": r[8],
                            "timestamp": r[9],
                            "rule_hits": r[10] if isinstance(r[10], list) else [],
                            "rule_score": r[11],
                            "threshold": r[12],
                        }
                    )

                for (sys_id, ip), evs in groups.items():
                    vec = extract_window_features(evs)
                    ml_score, ml_exp = explain_top_features(vec)
                    threshold = max(THRESHOLD_CRITICAL, evs[0]["threshold"])
                    is_whitelisted = ip in allowlist_ips or ip.startswith("127.") or ip == "148.113.247.81"

                    # Suprimir falsos positivos críticos para IPs en allowlist o crawlers benignos sin firmas de reglas
                    if is_whitelisted and ml_score >= THRESHOLD_WARNING:
                        ml_score = min(ml_score, 0.55)

                    for ev in evs:
                        rule_hits = ev["rule_hits"]
                        # Si es un recurso estático sin reglas disparadas, mantener score bajo en Zona Normal
                        if not rule_hits and STATIC_ASSET_RE.search(str(ev["endpoint"])):
                            final_score = round(min(0.25, ml_score * 0.5), 4)
                        else:
                            has_high_rule = any(r in ("R01", "R02", "R05", "R06") for r in rule_hits)
                            has_med_rule = any(r in ("R03", "R04", "R07") for r in rule_hits)
                            rule_base = (
                                0.90
                                if has_high_rule
                                else (0.76 if has_med_rule else ev["rule_score"])
                            )
                            final_score = round(max(rule_base, ml_score), 4)

                        if is_whitelisted and final_score >= threshold:
                            final_score = round(threshold - 0.05, 4)

                        sev = (
                            "critico"
                            if final_score >= threshold
                            else ("alerta" if final_score >= THRESHOLD_WARNING else "normal")
                        )

                        cur.execute(
                            """
                            UPDATE "telemetry"
                            SET
                              "ml_score" = %s,
                              "final_score" = %s,
                              "score" = %s,
                              "severity" = %s::"enum_telemetry_severity",
                              "explanation" = CASE
                                WHEN %s >= %s AND ("rule_hits" IS NULL OR jsonb_array_length("rule_hits") = 0)
                                THEN %s
                                ELSE COALESCE("explanation", "description")
                              END,
                              "processed" = true,
                              "updated_at" = NOW()
                            WHERE "id" = %s::uuid
                            """,
                            (
                                round(ml_score, 4),
                                final_score,
                                final_score,
                                sev,
                                ml_score,
                                THRESHOLD_WARNING,
                                ml_exp,
                                ev["id"],
                            ),
                        )
                        processed_count += 1

                    max_group_rule_score = max(e["rule_score"] for e in evs)
                    combined_group_score = round(max(max_group_rule_score, ml_score), 4)
                    if not is_whitelisted and (
                        ml_score >= THRESHOLD_WARNING or combined_group_score >= THRESHOLD_WARNING
                    ):
                        group_sev = (
                            "critico" if combined_group_score >= threshold else "alerta"
                        )
                        all_rules = sorted({r for e in evs for r in e["rule_hits"]})
                        source = "both" if all_rules else "ml"

                        cur.execute(
                            """
                            SELECT "id"::text FROM "detections"
                            WHERE "system_id" = %s::uuid AND "ip" = %s
                              AND "window_end" >= NOW() - INTERVAL '120 seconds'
                            ORDER BY "window_end" DESC LIMIT 1
                            """,
                            (sys_id, ip),
                        )
                        existing = cur.fetchone()
                        if existing:
                            cur.execute(
                                """
                                UPDATE "detections"
                                SET
                                  "ml_score" = %s,
                                  "final_score" = GREATEST("final_score", %s),
                                  "source" = %s::"enum_detections_source",
                                  "severity" = %s::"enum_detections_severity",
                                  "explanation" = CASE
                                    WHEN POSITION('Isolation Forest' IN "explanation") = 0
                                    THEN "explanation" || ' · ' || %s
                                    ELSE "explanation"
                                  END,
                                  "updated_at" = NOW()
                                WHERE "id" = %s::uuid
                                """,
                                (
                                    round(ml_score, 4),
                                    combined_group_score,
                                    source,
                                    group_sev,
                                    ml_exp,
                                    existing[0],
                                ),
                            )
                        elif ml_score >= THRESHOLD_CRITICAL:
                            cur.execute(
                                """
                                INSERT INTO "detections" (
                                  "id", "system_id", "ip", "window_start", "window_end",
                                  "source", "rule_ids", "ml_score", "final_score",
                                  "severity", "explanation", "event_count", "status",
                                  "created_at", "updated_at"
                                ) VALUES (
                                  %s::uuid, %s::uuid, %s, NOW() - INTERVAL '60 seconds', NOW(),
                                  %s::"enum_detections_source", %s::jsonb, %s, %s,
                                  %s::"enum_detections_severity", %s, %s, 'abierta'::"enum_detections_status",
                                  NOW(), NOW()
                                )
                                """,
                                (
                                    str(uuid.uuid4()),
                                    sys_id,
                                    ip,
                                    source,
                                    json.dumps(all_rules),
                                    round(ml_score, 4),
                                    combined_group_score,
                                    group_sev,
                                    ml_exp,
                                    len(evs),
                                ),
                            )

                conn.commit()
    except Exception as exc:
        print(f"[ml-worker] Error procesando lote: {exc}")
    return processed_count


async def background_scorer_loop():
    while True:
        try:
            await asyncio.to_thread(score_unprocessed_windows)
        except Exception as exc:
            print(f"[ml-worker] Error en loop: {exc}")
        await asyncio.sleep(10)


async def weekly_retrain_loop():
    while True:
        await asyncio.sleep(7 * 24 * 3600)
        try:
            res = await asyncio.to_thread(train_and_evaluate_model)
            print(
                f"[ml-worker] Reentrenamiento semanal completado: version={res['version']} promoted={res['promoted']}",
                flush=True,
            )
        except Exception as exc:
            print(f"[ml-worker] Error en reentrenamiento semanal: {exc}", flush=True)


TELEMETRY_RETENTION_DAYS = int(os.environ.get("TELEMETRY_RETENTION_DAYS", "30"))
DETECTION_RETENTION_DAYS = int(os.environ.get("DETECTION_RETENTION_DAYS", "90"))


def purge_old_records() -> Dict[str, int]:
    """Retención: telemetría > N días y detecciones cerradas/falso positivo > M días."""
    if not DATABASE_URI:
        return {"telemetry": 0, "detections": 0}
    with psycopg.connect(DATABASE_URI, connect_timeout=5) as conn:
        with conn.cursor() as cur:
            cur.execute(
                'DELETE FROM "telemetry" WHERE "created_at" < now() - make_interval(days => %s)',
                (TELEMETRY_RETENTION_DAYS,),
            )
            tel = cur.rowcount
            cur.execute(
                'DELETE FROM "detections" WHERE "status" IN (\'cerrada\', \'falso_positivo\') '
                'AND "window_end" < now() - make_interval(days => %s)',
                (DETECTION_RETENTION_DAYS,),
            )
            det = cur.rowcount
        conn.commit()
    return {"telemetry": tel, "detections": det}


async def daily_retention_loop():
    while True:
        try:
            res = await asyncio.to_thread(purge_old_records)
            print(f"[ml-worker] Retención aplicada: {res}", flush=True)
        except Exception as exc:
            print(f"[ml-worker] Error en retención: {exc}", flush=True)
        await asyncio.sleep(24 * 3600)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Reentrenar siempre al arrancar con la nueva calibración v2 (MinMaxScaler + umbrales 0.65/0.85)
    await asyncio.to_thread(train_and_evaluate_model)
    scorer_task = asyncio.create_task(background_scorer_loop())
    retrain_task = asyncio.create_task(weekly_retrain_loop())
    retention_task = asyncio.create_task(daily_retention_loop())
    yield
    scorer_task.cancel()
    retrain_task.cancel()
    retention_task.cancel()


app = FastAPI(title="MIDAS ML Worker", version="2.0.0", lifespan=lifespan)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "modelVersion": state.get("version"),
        "trainedAt": state.get("trained_at"),
        "sampleCount": state.get("sample_count"),
        "metrics": state.get("metrics"),
    }


@app.post("/train")
async def train_endpoint():
    result = await asyncio.to_thread(train_and_evaluate_model)
    return result
