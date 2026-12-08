import type { Where } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import { failure, json, publicUser, requireOperator } from '@/lib/soc-api'

let lastRetentionRun = 0
const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000 // Cada 6 horas

export async function GET(request: Request) {
  try {
    const { user, payload } = await requireOperator()

    // Retención automática (Etapa 2.4): normal > 14 días, alerta/crítico > 90 días
    const now = Date.now()
    if (now - lastRetentionRun > RETENTION_INTERVAL_MS) {
      lastRetentionRun = now
      payload.db.drizzle
        .execute(sql`
          DELETE FROM "telemetry"
          WHERE ("severity" = 'normal' AND "timestamp" < NOW() - INTERVAL '14 days')
             OR ("severity" IN ('alerta', 'critico') AND "timestamp" < NOW() - INTERVAL '90 days')
        `)
        .catch(() => {})
    }

    const url = new URL(request.url)
    const systemParam = url.searchParams.get('system')?.trim()
    const desdeParam = url.searchParams.get('desde')?.trim()
    const hastaParam = url.searchParams.get('hasta')?.trim()
    const severityParam = url.searchParams.get('severity')?.trim()
    const ipParam = url.searchParams.get('ip')?.trim()
    const cursorParam = Number(url.searchParams.get('cursor') || 0)
    const limitParam = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') || 200)))

    const andConditions: Where[] = []
    if (systemParam) andConditions.push({ system: { equals: systemParam } })
    if (severityParam && ['normal', 'alerta', 'critico'].includes(severityParam)) {
      andConditions.push({ severity: { equals: severityParam } })
    }
    if (ipParam) andConditions.push({ ip: { contains: ipParam } })
    if (desdeParam) andConditions.push({ timestamp: { greater_than_equal: desdeParam } })
    if (hastaParam) andConditions.push({ timestamp: { less_than_equal: hastaParam } })
    if (cursorParam > 0) andConditions.push({ eventNumber: { less_than: cursorParam } })

    const telemetryWhere: Where | undefined =
      andConditions.length > 0 ? { and: andConditions } : undefined

    const [
      systems,
      users,
      telemetry,
      actions,
      detections,
      blocks,
      allowlist,
      mlModels,
      notifications,
      minuteAggRes,
    ] = await Promise.all([
      payload.find({
        collection: 'systems',
        overrideAccess: false,
        user,
        limit: 100,
        sort: 'code',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'users',
        overrideAccess: false,
        user,
        limit: 100,
        sort: 'createdAt',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'telemetry',
        overrideAccess: false,
        user,
        where: telemetryWhere,
        limit: limitParam,
        sort: '-eventNumber',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'soc-actions',
        overrideAccess: false,
        user,
        limit: 100,
        sort: '-createdAt',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'detections',
        overrideAccess: false,
        user,
        where: systemParam ? { system: { equals: systemParam } } : undefined,
        limit: 100,
        sort: '-windowEnd',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'blocks',
        overrideAccess: false,
        user,
        limit: 100,
        sort: '-createdAt',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'allowlist',
        overrideAccess: false,
        user,
        limit: 100,
        sort: 'ip',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'ml-models',
        overrideAccess: false,
        user,
        limit: 10,
        sort: '-trainedAt',
        depth: 0,
        pagination: false,
      }),
      payload.find({
        collection: 'notifications',
        overrideAccess: false,
        user,
        limit: 50,
        sort: '-sentAt',
        depth: 0,
        pagination: false,
      }),
      payload.db.drizzle.execute(sql`
        SELECT
          "system_id"::text AS "systemId",
          to_char(date_trunc('minute', "timestamp") AT TIME ZONE 'UTC', 'HH24:MI') AS "minute",
          COUNT(*)::int AS "reqCount",
          ROUND(MAX(COALESCE("final_score", "score", 0))::numeric, 4)::float AS "maxScore",
          COUNT(*) FILTER (WHERE "severity" IN ('alerta', 'critico'))::int AS "anomalyCount"
        FROM "telemetry"
        WHERE "timestamp" >= NOW() - INTERVAL '24 hours'
        GROUP BY "system_id", date_trunc('minute', "timestamp")
        ORDER BY date_trunc('minute', "timestamp") ASC
        LIMIT 300
      `),
    ])

    const nextCursor =
      telemetry.docs.length === limitParam ? telemetry.docs.at(-1)?.eventNumber ?? null : null

    return json({
      user: publicUser(user),
      systems: systems.docs.map(({ tokenHash: _hash, ...system }) => system),
      users: users.docs.map(publicUser),
      events: telemetry.docs.map((event) => ({
        ...event,
        id: event.eventNumber,
        recordId: event.id,
      })),
      nextCursor,
      actions: actions.docs,
      detections: detections.docs,
      blocks: blocks.docs,
      allowlist: allowlist.docs,
      mlModels: mlModels.docs,
      notifications: notifications.docs,
      minuteSeries: minuteAggRes.rows ?? [],
    })
  } catch (error) {
    return failure(error)
  }
}
