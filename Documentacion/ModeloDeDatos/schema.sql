-- MIDAS SIEM — Esquema PostgreSQL 16 (Supabase)
-- Generado a partir de las colecciones Payload 3.93.0 y migraciones en Backend/backend/src/migrations/

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Operadores y Administradores
CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar NOT NULL UNIQUE,
  salt varchar,
  hash varchar,
  login_attempts numeric DEFAULT 0,
  lock_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar NOT NULL UNIQUE,
  name varchar(100) NOT NULL,
  host varchar(253) NOT NULL UNIQUE,
  architecture varchar(200) NOT NULL,
  threshold numeric NOT NULL DEFAULT 0.85,
  threshold_label varchar DEFAULT 'Crítico',
  token_hint varchar,
  token_hash varchar,
  status varchar DEFAULT 'waiting',
  last_seen timestamptz,
  event_count numeric DEFAULT 0,
  normal_count numeric DEFAULT 0,
  anomaly_count numeric DEFAULT 0,
  db_latency numeric,
  ws_latency numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar NOT NULL UNIQUE,
  name varchar(100) NOT NULL,
  role varchar NOT NULL DEFAULT 'ANALISTA_SOC',
  status varchar NOT NULL DEFAULT 'active',
  email_alerts boolean DEFAULT false,
  slack_alerts boolean DEFAULT false,
  last_access_label varchar,
  active_system_id uuid REFERENCES systems(id) ON DELETE SET NULL,
  salt varchar,
  hash varchar,
  login_attempts numeric DEFAULT 0,
  lock_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Ingesta y Telemetría
CREATE TABLE IF NOT EXISTS telemetry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_number numeric NOT NULL,
  system_id uuid NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
  timestamp timestamptz NOT NULL,
  time varchar NOT NULL,
  host varchar,
  ip varchar NOT NULL,
  method varchar NOT NULL,
  endpoint varchar NOT NULL,
  code numeric NOT NULL,
  bytes numeric DEFAULT 0,
  request_time numeric DEFAULT 0,
  user_agent varchar,
  referer varchar,
  rule_hits jsonb,
  ml_score numeric,
  final_score numeric,
  severity varchar DEFAULT 'normal',
  score numeric NOT NULL,
  vector varchar NOT NULL,
  description text NOT NULL,
  explanation text,
  processed boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS telemetry_system_timestamp_idx ON telemetry (system_id, timestamp);
CREATE INDEX IF NOT EXISTS telemetry_ip_timestamp_idx ON telemetry (ip, timestamp);
CREATE INDEX IF NOT EXISTS telemetry_severity_idx ON telemetry (severity);
CREATE INDEX IF NOT EXISTS telemetry_processed_idx ON telemetry (processed);

-- 3. Detecciones e Incidentes
CREATE TABLE IF NOT EXISTS detections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id uuid NOT NULL REFERENCES systems(id) ON DELETE CASCADE,
  ip varchar NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  source varchar NOT NULL DEFAULT 'rule',
  rule_ids jsonb,
  ml_score numeric,
  final_score numeric NOT NULL,
  severity varchar NOT NULL DEFAULT 'alerta',
  explanation text NOT NULL,
  event_count numeric NOT NULL DEFAULT 1,
  status varchar NOT NULL DEFAULT 'abierta',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS detections_system_window_idx ON detections (system_id, window_start);
CREATE INDEX IF NOT EXISTS detections_ip_system_idx ON detections (ip, system_id);
CREATE INDEX IF NOT EXISTS detections_status_idx ON detections (status);

-- 4. Bloqueos y Allowlist
CREATE TABLE IF NOT EXISTS allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip varchar NOT NULL UNIQUE,
  reason varchar(240) NOT NULL,
  active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip varchar NOT NULL,
  system_id uuid REFERENCES systems(id) ON DELETE SET NULL,
  detection_id uuid REFERENCES detections(id) ON DELETE SET NULL,
  reason varchar(500) NOT NULL,
  ttl_minutes numeric NOT NULL DEFAULT 60,
  expires_at timestamptz,
  status varchar NOT NULL DEFAULT 'propuesto',
  requested_by varchar NOT NULL,
  approved_by varchar,
  applied_at timestamptz,
  auto boolean DEFAULT false,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS blocks_ip_status_idx ON blocks (ip, status);
CREATE INDEX IF NOT EXISTS blocks_status_expires_idx ON blocks (status, expires_at);

-- 5. Notificaciones, Auditoría y Modelos ML
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  detection_id uuid REFERENCES detections(id) ON DELETE SET NULL,
  system_id uuid REFERENCES systems(id) ON DELETE SET NULL,
  ip varchar,
  recipient varchar NOT NULL,
  channel varchar NOT NULL DEFAULT 'email',
  status varchar NOT NULL DEFAULT 'sent',
  subject varchar NOT NULL,
  error text,
  sent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_system_sent_idx ON notifications (system_id, sent_at);

CREATE TABLE IF NOT EXISTS soc_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES telemetry(id) ON DELETE SET NULL,
  detection_id uuid REFERENCES detections(id) ON DELETE SET NULL,
  block_id uuid REFERENCES blocks(id) ON DELETE SET NULL,
  operator_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action varchar NOT NULL,
  message varchar(2000) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ml_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version varchar NOT NULL UNIQUE,
  trained_at timestamptz NOT NULL,
  sample_count numeric NOT NULL,
  features jsonb,
  metrics jsonb,
  active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alt varchar NOT NULL,
  url varchar,
  filename varchar,
  mime_type varchar,
  filesize numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
