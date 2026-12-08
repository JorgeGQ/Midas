import 'server-only'
import { randomUUID } from 'crypto'
import { sql } from '@payloadcms/db-postgres'
import { getPayloadClient } from '@/lib/payload'
import { evaluateWindowRules, type RawTelemetryCandidate } from '@/detection/rules'
import { isProtectedIp } from '@/lib/ip-guard'
import { dispatchDetectionAlert } from '@/lib/alerts'

export async function processDetectionWindows(
  pairs: Array<{ systemId: string; systemName: string; systemHost: string; threshold: number; ip: string }>,
): Promise<void> {
  if (pairs.length === 0) return
  const payload = await getPayloadClient()
  const db = payload.db.drizzle

  // Cargar allowlist activa una sola vez por ciclo
  const allowRes = await payload.find({
    collection: 'allowlist',
    overrideAccess: true,
    where: { active: { equals: true } },
    limit: 500,
    depth: 0,
  })
  const allowEntries = allowRes.docs.map((d) => d.ip)

  const now = new Date()
  const windowEnd = new Date(Math.ceil(now.getTime() / 60_000) * 60_000)
  const windowStart = new Date(windowEnd.getTime() - 60_000)
  const windowStartIso = windowStart.toISOString()
  const windowEndIso = windowEnd.toISOString()

  for (const pair of pairs) {
    // Obtener todos los eventos de los últimos 60 segundos para esta IP + sistema
    const recentRes = await db.execute(sql`
      SELECT
        "ip",
        "host",
        "method"::text AS "method",
        "endpoint",
        "code"::int AS "code",
        COALESCE("bytes", 0)::float AS "bytes",
        COALESCE("request_time", 0)::float AS "requestTime",
        COALESCE("user_agent", '-') AS "userAgent",
        "timestamp"::text AS "timestamp"
      FROM "telemetry"
      WHERE "system_id" = ${pair.systemId}::uuid
        AND "ip" = ${pair.ip}
        AND "timestamp" >= NOW() - INTERVAL '60 seconds'
      ORDER BY "timestamp" DESC
      LIMIT 300
    `)

    const candidates = (recentRes.rows ?? []) as unknown as RawTelemetryCandidate[]
    if (candidates.length === 0) continue

    const protCheck = isProtectedIp(pair.ip, allowEntries)
    const calThreshold = Math.max(0.85, pair.threshold || 0.85)
    const result = evaluateWindowRules(candidates, {
      threshold: calThreshold,
      isInternalOrAllowlisted: protCheck.protected,
    })
    if (result.ruleIds.length === 0) continue

    // Verificar si ya existe una detección abierta en los últimos 2 minutos para deduplicar (IP + sistema + ventana)
    const existingDet = await db.execute(sql`
      SELECT "id", "rule_ids", "ml_score", "final_score", "event_count"
      FROM "detections"
      WHERE "system_id" = ${pair.systemId}::uuid
        AND "ip" = ${pair.ip}
        AND "window_end" >= NOW() - INTERVAL '120 seconds'
      ORDER BY "window_end" DESC
      LIMIT 1
    `)

    let detectionId: string
    const existingRow = existingDet.rows?.[0] as
      | {
          id: string
          rule_ids: string[] | null
          ml_score: number | null
          final_score: number
          event_count: number
        }
      | undefined

    const mlScore = existingRow?.ml_score ? Number(existingRow.ml_score) : null
    const finalScore = Math.max(result.score, mlScore ?? 0)
    const severity: 'normal' | 'alerta' | 'critico' =
      finalScore >= calThreshold ? 'critico' : finalScore >= 0.65 ? 'alerta' : 'normal'
    const source = mlScore && mlScore >= 0.65 ? 'both' : 'rule'

    if (existingRow) {
      detectionId = existingRow.id
      const mergedRules = Array.from(
        new Set([...(Array.isArray(existingRow.rule_ids) ? existingRow.rule_ids : []), ...result.ruleIds]),
      )
      await db.execute(sql`
        UPDATE "detections"
        SET
          "window_end" = ${windowEndIso}::timestamptz,
          "source" = ${source}::"enum_detections_source",
          "rule_ids" = ${JSON.stringify(mergedRules)}::jsonb,
          "final_score" = ${finalScore},
          "severity" = ${severity}::"enum_detections_severity",
          "explanation" = ${result.explanation},
          "event_count" = ${candidates.length},
          "updated_at" = NOW()
        WHERE "id" = ${detectionId}::uuid
      `)
    } else {
      detectionId = randomUUID()
      await db.execute(sql`
        INSERT INTO "detections" (
          "id",
          "system_id",
          "ip",
          "window_start",
          "window_end",
          "source",
          "rule_ids",
          "final_score",
          "severity",
          "explanation",
          "event_count",
          "status",
          "created_at",
          "updated_at"
        ) VALUES (
          ${detectionId}::uuid,
          ${pair.systemId}::uuid,
          ${pair.ip},
          ${windowStartIso}::timestamptz,
          ${windowEndIso}::timestamptz,
          ${source}::"enum_detections_source",
          ${JSON.stringify(result.ruleIds)}::jsonb,
          ${finalScore},
          ${severity}::"enum_detections_severity",
          ${result.explanation},
          ${candidates.length},
          'abierta'::"enum_detections_status",
          NOW(),
          NOW()
        )
      `)
    }

    // Auto-propuesta de bloqueo (Etapa 5.4): R01/R05/R06 crean block auto=true, status=aprobado, TTL=60m; el resto propuesto
    if (!protCheck.protected && severity !== 'normal') {
      const existingBlock = await db.execute(sql`
        SELECT "id" FROM "blocks"
        WHERE "ip" = ${pair.ip}
          AND "status" IN ('propuesto', 'aprobado', 'aplicado')
        LIMIT 1
      `)
      if (!existingBlock.rows?.length) {
        const blockId = randomUUID()
        const isAutoApprove = result.autoBlock
        const blockStatus = isAutoApprove ? 'aprobado' : 'propuesto'
        const expiresAtIso = new Date(Date.now() + 60 * 60 * 1000).toISOString()
        await db.execute(sql`
          INSERT INTO "blocks" (
            "id",
            "ip",
            "system_id",
            "detection_id",
            "reason",
            "ttl_minutes",
            "expires_at",
            "status",
            "requested_by",
            "approved_by",
            "auto",
            "created_at",
            "updated_at"
          ) VALUES (
            ${blockId}::uuid,
            ${pair.ip},
            ${pair.systemId}::uuid,
            ${detectionId}::uuid,
            ${result.explanation},
            60,
            ${expiresAtIso}::timestamptz,
            ${blockStatus}::"enum_blocks_status",
            'Motor MIDAS (Auto)',
            ${isAutoApprove ? 'Política Alta Certeza (R01/R05/R06)' : null},
            ${isAutoApprove},
            NOW(),
            NOW()
          )
        `)

        const actionId = randomUUID()
        await db.execute(sql`
          INSERT INTO "soc_actions" (
            "id",
            "detection_id",
            "block_id",
            "action",
            "message",
            "created_at",
            "updated_at"
          ) VALUES (
            ${actionId}::uuid,
            ${detectionId}::uuid,
            ${blockId}::uuid,
            ${isAutoApprove ? 'Bloqueo aprobado' : 'Bloqueo solicitado'}::"enum_soc_actions_action",
            ${`[${isAutoApprove ? 'AUTO-APROBADO TTL 60m' : 'PROPUESTO'}] IP ${pair.ip} — ${result.explanation}`},
            NOW(),
            NOW()
          )
        `)
      }
    }

    // Enviar alerta por correo si supera el umbral crítico calibrado del sistema (>= 0.85)
    if (finalScore >= calThreshold && !protCheck.protected) {
      await dispatchDetectionAlert({
        detectionId,
        systemId: pair.systemId,
        systemName: pair.systemName,
        systemHost: pair.systemHost,
        ip: pair.ip,
        severity,
        finalScore,
        explanation: result.explanation,
        ruleIds: result.ruleIds,
      }).catch(() => {})
    }
  }
}
