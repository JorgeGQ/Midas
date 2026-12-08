import { timingSafeEqual, randomUUID } from 'crypto'
import { sql } from '@payloadcms/db-postgres'
import { getPayloadClient } from '@/lib/payload'
import { processDetectionWindows } from '@/detection/engine'
import { isBenignNoiseEvent } from '@/detection/rules'
import { socStreamBus } from '@/lib/soc-stream'

const MAX_BATCH_SIZE = 1000
const MAX_URI_LEN = 2048
const MAX_UA_LEN = 512
const MAX_REF_LEN = 1024
const MAX_HOST_LEN = 253

const VALID_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'WS',
  'OTHER',
])

interface SystemEntry {
  id: string
  name: string
  host: string
  threshold: number
}

let cachedSystems: { expiresAt: number; list: SystemEntry[] } | null = null

async function getSystemsMap(): Promise<SystemEntry[]> {
  const now = Date.now()
  if (cachedSystems && cachedSystems.expiresAt > now) {
    return cachedSystems.list
  }
  const payload = await getPayloadClient()
  // overrideAccess: true documentado (Regla 3): el endpoint de ingesta es un servicio M2M autenticado por MIDAS_INGEST_TOKEN
  const res = await payload.find({
    collection: 'systems',
    overrideAccess: true,
    limit: 100,
    depth: 0,
  })
  const list: SystemEntry[] = res.docs.map((doc) => ({
    id: doc.id,
    name: doc.name || doc.host,
    host: (doc.host || '').toLowerCase().trim(),
    threshold: typeof doc.threshold === 'number' ? Math.max(0.85, doc.threshold) : 0.85,
  }))
  cachedSystems = { expiresAt: now + 15_000, list }
  return list
}

function verifyBearerToken(authHeader: string | null): boolean {
  const expected = process.env.MIDAS_INGEST_TOKEN
  if (!expected || expected.length < 16 || !authHeader) return false
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  if (!match) return false
  const provided = match[1].trim()
  const bufExpected = Buffer.from(expected, 'utf8')
  const bufProvided = Buffer.from(provided, 'utf8')
  if (bufExpected.length !== bufProvided.length) return false
  return timingSafeEqual(bufExpected, bufProvided)
}

function cleanString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback
  // Strip control characters and null bytes from untrusted logs
  return val.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen) || fallback
}

function extractRealIp(raw: Record<string, unknown>): string {
  const cfIp = cleanString(raw.http_cf_connecting_ip, 64)
  if (cfIp && cfIp !== '-') return cfIp

  const xff = cleanString(raw.http_x_forwarded_for, 256)
  if (xff && xff !== '-') {
    const first = xff.split(',')[0]?.trim()
    if (first) return first.slice(0, 64)
  }

  const remote = cleanString(raw.remote_addr ?? raw.ip, 64, '0.0.0.0')
  return remote === '-' ? '0.0.0.0' : remote
}

function evaluateInitialHeuristics(
  method: string,
  uri: string,
  status: number,
  ua: string,
  threshold: number,
): {
  score: number
  severity: 'normal' | 'alerta' | 'critico'
  vector: string
  description: string
  ruleHits: string[]
} {
  const lowerUri = uri.toLowerCase()
  const lowerUa = ua.toLowerCase()
  const hits: string[] = []
  let score = 0.08
  let vector = 'Tráfico HTTP'
  let description = `Petición ${method} ${status} procesada desde Nginx.`

  // Supresión de ruido: recursos estáticos de Nginx, query params benignos y crawlers legítimos
  if (isBenignNoiseEvent(uri, ua)) {
    return {
      score: 0.05,
      severity: 'normal',
      vector: 'Tráfico HTTP',
      description: `Recurso estático o parámetro benigno verificado (${method} ${status}).`,
      ruleHits: [],
    }
  }

  // R03: SQLi signatures (Zona Alerta: 0.80)
  if (
    /(union\s+select|select\s+.*\s+from|'\s*or\s*['1]|sleep\s*\(|benchmark\s*\(|information_schema|waitfor\s+delay)/i.test(
      lowerUri,
    )
  ) {
    hits.push('R03')
    score = Math.max(score, 0.8)
    vector = 'SQL Injection (R03)'
    description = `Firma de inyección SQL detectada en URI (${method} ${status}).`
  }

  // R04: XSS signatures (Zona Alerta: 0.78)
  if (/(<script|%3cscript|javascript:|onerror\s*=|onload\s*=|alert\s*\()/i.test(lowerUri)) {
    hits.push('R04')
    score = Math.max(score, 0.78)
    vector = 'Cross-Site Scripting (R04)'
    description = `Intento de inyección de script (XSS) en parámetros de URI.`
  }

  // R05: Path traversal / Sensitive files (Zona Crítica: 0.90)
  if (
    /(\.\.\/|\.\.%2f|\/\.env|\/\.git|wp-admin|wp-login|wp-config|\/etc\/passwd|phpmyadmin|vendor\/phpunit|actuator)/i.test(
      lowerUri,
    )
  ) {
    hits.push('R05')
    score = Math.max(score, 0.9)
    vector = 'Ruta Sensible / Traversal (R05)'
    description = `Sondeo a archivo sensible o ruta administrativa no autorizada (${uri.slice(0, 80)}).`
  }

  // R06: Scanner User-Agent or binary probe (Zona Crítica: 0.92)
  if (
    /(sqlmap|nikto|nuclei|ffuf|gobuster|masscan|zgrab|nmap|dirbuster|censysinspect|acunetix|nessus)/i.test(
      lowerUa,
    ) ||
    /(\\x[0-9a-f]{2}|gh0st|^pri\s+\*)/i.test(uri)
  ) {
    hits.push('R06')
    score = Math.max(score, 0.92)
    vector = 'Escáner Automatizado (R06)'
    description = `Huella de escáner de vulnerabilidades o sonda binaria (${ua ? ua.slice(0, 60) : 'sonda cruda'}).`
  }

  // Respuestas aisladas 401/403/404 se mantienen en Zona Normal (< 0.65) salvo ráfaga en ventana
  if (hits.length === 0) {
    if (status === 401 || status === 403) {
      score = 0.42
      vector = 'Intento de Autenticación'
      description = `Respuesta ${status} aislada en ruta protegida (${uri.slice(0, 80)}).`
    } else if (status >= 500) {
      score = 0.55
      vector = 'Error de Servidor (5xx)'
      description = `Respuesta HTTP ${status} del servicio upstream.`
    } else if (status === 404 || status === 405 || status === 400) {
      score = 0.22
      vector = 'Tráfico HTTP'
      description = `Respuesta HTTP ${status} en ruta no existente o método no permitido.`
    }
  }

  // Umbrales recalibrados: Normal < 0.65 | Alerta 0.65 - 0.85 | Crítico >= 0.85
  const severity: 'normal' | 'alerta' | 'critico' =
    score >= threshold ? 'critico' : score >= 0.65 ? 'alerta' : 'normal'

  return { score, severity, vector, description, ruleHits: hits }
}

export async function POST(request: Request) {
  if (!verifyBearerToken(request.headers.get('authorization'))) {
    return Response.json({ error: 'Token de ingesta no válido.' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'JSON malformado.' }, { status: 400 })
  }

  const rawEvents: unknown[] = Array.isArray(body)
    ? body
    : body && typeof body === 'object' && Array.isArray((body as { events?: unknown[] }).events)
      ? (body as { events: unknown[] }).events
      : [body]

  if (rawEvents.length === 0) {
    return Response.json({ accepted: 0, discarded: 0 }, { status: 202 })
  }
  if (rawEvents.length > MAX_BATCH_SIZE) {
    return Response.json(
      { error: `Lote excede el máximo de ${MAX_BATCH_SIZE} eventos.` },
      { status: 400 },
    )
  }

  const systems = await getSystemsMap()
  if (systems.length === 0) {
    return Response.json({ accepted: 0, discarded: rawEvents.length }, { status: 202 })
  }

  const fallbackSystem =
    systems.find((s) => s.host === 'xicode.site') ?? systems[systems.length - 1]
  const selfHost = (process.env.PUBLIC_URL || 'https://midas.xicode.site')
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .toLowerCase()

  const payload = await getPayloadClient()
  const db = payload.db.drizzle

  // Obtain starting event_number sequence
  const maxRes = await db.execute(
    sql`SELECT COALESCE(MAX("event_number"), 1000)::int AS max_num FROM "telemetry"`,
  )
  let nextEventNumber = Number((maxRes.rows?.[0] as { max_num?: number })?.max_num ?? 1000)

  let accepted = 0
  let discarded = 0
  const statsBySystem = new Map<
    string,
    { total: number; normal: number; anomaly: number; lastSeen: string }
  >()
  const windowPairs = new Map<
    string,
    { systemId: string; systemName: string; systemHost: string; threshold: number; ip: string }
  >()

  const valuesSql: ReturnType<typeof sql>[] = []

  for (const item of rawEvents) {
    if (!item || typeof item !== 'object') {
      discarded++
      continue
    }
    const raw = item as Record<string, unknown>

    const hostRaw = cleanString(raw.host ?? raw.server_name, MAX_HOST_LEN)
      .toLowerCase()
      .split(':')[0]

    // Ignorar tráfico dirigido al propio panel SIEM para no generar bucle
    if (hostRaw && hostRaw === selfHost) {
      discarded++
      continue
    }

    const uri = cleanString(raw.request_uri ?? raw.endpoint, MAX_URI_LEN, '/')
    if (uri.startsWith('/soc-api/') || uri.startsWith('/ingest/')) {
      discarded++
      continue
    }

    const matchedSystem =
      systems.find((s) => s.host === hostRaw) ??
      systems.find((s) => hostRaw.endsWith(`.${s.host}`)) ??
      fallbackSystem
    if (!matchedSystem) {
      discarded++
      continue
    }

    const rawMethod = cleanString(raw.request_method ?? raw.method, 16, 'GET').toUpperCase()
    const method = VALID_METHODS.has(rawMethod) ? rawMethod : 'OTHER'
    const status = Math.max(100, Math.min(599, Number(raw.status ?? raw.code) || 200))
    const bytes = Math.max(0, Number(raw.body_bytes_sent ?? raw.bytes) || 0)
    const requestTime = Math.max(0, Number(raw.request_time ?? raw.requestTime) || 0)
    const ua = cleanString(raw.http_user_agent ?? raw.userAgent, MAX_UA_LEN, '-')
    const referer = cleanString(raw.http_referer ?? raw.referer, MAX_REF_LEN, '-')
    const ip = extractRealIp(raw)

    const parsedDate = raw.time_iso8601 ? new Date(String(raw.time_iso8601)) : new Date()
    const ts = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate
    const isoTs = ts.toISOString()
    const timeLabel = `${isoTs.slice(11, 19)} UTC`

    const evalResult = evaluateInitialHeuristics(
      method,
      uri,
      status,
      ua,
      matchedSystem.threshold,
    )

    nextEventNumber++
    const id = randomUUID()
    const ruleHitsJson = JSON.stringify(evalResult.ruleHits)

    valuesSql.push(sql`(
      ${id}::uuid,
      ${nextEventNumber},
      ${matchedSystem.id}::uuid,
      ${isoTs}::timestamptz,
      ${timeLabel},
      ${hostRaw || matchedSystem.host},
      ${ip},
      ${method}::"enum_telemetry_method",
      ${uri},
      ${status},
      ${bytes},
      ${requestTime},
      ${ua},
      ${referer},
      ${ruleHitsJson}::jsonb,
      ${evalResult.score},
      ${evalResult.severity}::"enum_telemetry_severity",
      ${evalResult.score},
      ${evalResult.vector},
      ${evalResult.description},
      ${evalResult.description},
      false,
      NOW(),
      NOW()
    )`)

    const currentStats = statsBySystem.get(matchedSystem.id) ?? {
      total: 0,
      normal: 0,
      anomaly: 0,
      lastSeen: isoTs,
    }
    currentStats.total++
    if (evalResult.severity === 'normal') {
      currentStats.normal++
    } else {
      currentStats.anomaly++
    }
    if (isoTs > currentStats.lastSeen) {
      currentStats.lastSeen = isoTs
    }
    statsBySystem.set(matchedSystem.id, currentStats)
    windowPairs.set(`${matchedSystem.id}:${ip}`, {
      systemId: matchedSystem.id,
      systemName: matchedSystem.name,
      systemHost: matchedSystem.host,
      threshold: matchedSystem.threshold,
      ip,
    })
    accepted++
  }

  if (valuesSql.length > 0) {
    await db.execute(sql`
      INSERT INTO "telemetry" (
        "id",
        "event_number",
        "system_id",
        "timestamp",
        "time",
        "host",
        "ip",
        "method",
        "endpoint",
        "code",
        "bytes",
        "request_time",
        "user_agent",
        "referer",
        "rule_hits",
        "final_score",
        "severity",
        "score",
        "vector",
        "description",
        "explanation",
        "processed",
        "created_at",
        "updated_at"
      ) VALUES ${sql.join(valuesSql, sql`, `)}
    `)

    for (const [sysId, st] of statsBySystem.entries()) {
      await db.execute(sql`
        UPDATE "systems"
        SET
          "status" = 'online',
          "last_seen" = ${st.lastSeen}::timestamptz,
          "event_count" = COALESCE("event_count", 0) + ${st.total},
          "normal_count" = COALESCE("normal_count", 0) + ${st.normal},
          "anomaly_count" = COALESCE("anomaly_count", 0) + ${st.anomaly},
          "updated_at" = NOW()
        WHERE "id" = ${sysId}::uuid
      `)
    }

    await processDetectionWindows(Array.from(windowPairs.values())).catch(() => {})
    socStreamBus.notifyUpdate('ingest')
  }

  return Response.json({ accepted, discarded }, { status: 202 })
}
