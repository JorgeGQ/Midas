import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import config from '@payload-config'

async function seed() {
  console.log('Iniciando conexión a la base de datos...')
  const payload = await getPayload({ config })
  await payload.db.drizzle.execute(sql`DELETE FROM payload_migrations WHERE batch = -1;`)
  await payload.db.drizzle.execute(
    sql`UPDATE "users" SET "login_attempts" = 0, "lock_until" = NULL;`,
  )
  await payload.db.drizzle.execute(
    sql`UPDATE "admins" SET "login_attempts" = 0, "lock_until" = NULL;`,
  )
  console.log('Conexión establecida con éxito.')

  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@midas.local').toLowerCase()
  const password = process.env.SEED_PASSWORD || 'AdminPassword123!'
  const [local, domain] = email.split('@')

  const ensure = async (collection: 'admins' | 'users', mail: string, data: Record<string, unknown>) => {
    const found = await payload.find({ collection, where: { email: { equals: mail } }, limit: 1 })
    if (found.totalDocs && found.docs[0]) {
      await payload.update({
        collection,
        id: found.docs[0].id,
        data: { password, ...data } as never,
      })
      console.log(`= ${collection}: ${mail} actualizado`)
      return
    }
    await payload.create({ collection, data: { email: mail, password, ...data } as never })
    console.log(`+ ${collection}: ${mail} creado`)
  }

  await ensure('admins', email, {})
  await ensure('users', email, {
    name: 'Administrador',
    role: 'ADMIN',
    status: 'active',
    emailAlerts: true,
  })
  await ensure('users', `${local}+analista@${domain}`, {
    name: 'Analista SOC',
    role: 'ANALISTA_SOC',
    status: 'active',
    emailAlerts: true,
  })
  await ensure('users', `${local}+auditor@${domain}`, {
    name: 'Auditor',
    role: 'AUDITOR',
    status: 'active',
    emailAlerts: false,
  })

  const defaultHosts = 'elclubdelatrivia.xicode.site,xicode.site'
  const knownNames: Record<string, { code: string; name: string; architecture: string }> = {
    'elclubdelatrivia.xicode.site': {
      code: 'SYS-TRIVIA',
      name: 'El Club de la Trivia',
      architecture: 'Docker (127.0.0.1:3001) + Nginx Host TLS',
    },
    'xicode.site': {
      code: 'SYS-VPSDEF',
      name: 'VPS Default / Dominio Raíz',
      architecture: 'Nginx Host Default Server (148.113.247.81)',
    },
  }
  const hosts = (process.env.SEED_SYSTEM_HOSTS || defaultHosts)
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
  for (const host of hosts) {
    const found = await payload.find({ collection: 'systems', where: { host: { equals: host } }, limit: 1 })
    if (found.totalDocs) {
      console.log(`= system: ${host} ya existe`)
      continue
    }
    const meta = knownNames[host]
    await payload.create({
      collection: 'systems',
      data: {
        code: meta?.code || `SYS-${host.replace(/[^a-z0-9]/g, '').slice(0, 6).toUpperCase()}`,
        name: meta?.name || host,
        host,
        architecture: meta?.architecture || 'Docker + Nginx (host)',
        threshold: 0.85,
        tokenHint: 'No requerida (ingesta por logs de Nginx)',
      },
    })
    console.log(`+ system: ${host} creado`)
  }

  // Actualizar sistemas existentes al nuevo umbral crítico calibrado (0.85) y recalibrar telemetría previa
  await payload.db.drizzle.execute(sql`
    UPDATE "systems" SET "threshold" = 0.85 WHERE "threshold" < 0.85;
  `)
  await payload.db.drizzle.execute(sql`
    UPDATE "telemetry"
    SET "severity" = CASE
      WHEN COALESCE("final_score", "score") >= 0.85 THEN 'critico'::"enum_telemetry_severity"
      WHEN COALESCE("final_score", "score") >= 0.65 THEN 'alerta'::"enum_telemetry_severity"
      ELSE 'normal'::"enum_telemetry_severity"
    END;
  `)

  // Asegurar que el sistema activo por defecto apunte al primer host real
  const primarySys = await payload.find({
    collection: 'systems',
    where: { host: { equals: hosts[0] } },
    limit: 1,
  })
  if (primarySys.docs[0]) {
    await payload.db.drizzle.execute(sql`
      UPDATE "users" SET "active_system_id" = ${primarySys.docs[0].id}::uuid
      WHERE "active_system_id" IS NULL
         OR "active_system_id" IN (SELECT "id" FROM "systems" WHERE "host" IN ('demo.local', 'midas.local'))
    `)
    await payload.db.drizzle.execute(sql`
      DELETE FROM "systems" WHERE "host" IN ('demo.local', 'midas.local')
    `)
    await payload.db.drizzle.execute(sql`
      UPDATE "telemetry"
      SET "system_id" = ${primarySys.docs[0].id}::uuid
      WHERE "host" = 'elclubdelatrivia.xicode.site'
    `)
    await payload.db.drizzle.execute(sql`
      UPDATE "systems" s
      SET
        "event_count" = sub.total,
        "normal_count" = sub.normal,
        "anomaly_count" = sub.anomaly,
        "status" = CASE WHEN sub.total > 0 THEN 'online'::"enum_systems_status" ELSE s."status" END,
        "last_seen" = COALESCE(sub.last_ts, s."last_seen")
      FROM (
        SELECT
          "system_id",
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE "severity" = 'normal')::int AS normal,
          COUNT(*) FILTER (WHERE "severity" IN ('alerta', 'critico'))::int AS anomaly,
          MAX("timestamp") AS last_ts
        FROM "telemetry"
        GROUP BY "system_id"
      ) sub
      WHERE s."id" = sub."system_id"
    `)
  }

  // Sembrar allowlist por defecto (IP propia del VPS, IP de administración y rangos de Cloudflare)
  const defaultAllowlist = [
    { ip: '148.113.247.81', reason: 'IP pública del propio VPS (MIDAS Host)' },
    { ip: '201.114.35.114', reason: 'IP de administración (Operador SOC)' },
    { ip: '127.0.0.1', reason: 'Loopback local del servidor' },
    { ip: '172.64.0.0/13', reason: 'Proxy inverso Cloudflare (rango primario)' },
    { ip: '104.16.0.0/13', reason: 'Proxy inverso Cloudflare (rango secundario)' },
  ]
  for (const item of defaultAllowlist) {
    const found = await payload.find({
      collection: 'allowlist',
      where: { ip: { equals: item.ip } },
      limit: 1,
    })
    if (!found.totalDocs) {
      await payload.create({
        collection: 'allowlist',
        data: { ip: item.ip, reason: item.reason, active: true },
      })
      console.log(`+ allowlist: ${item.ip} creada`)
    }
  }

  // Sembrar registro inicial de modelo Isolation Forest si no existe aún
  const existingModels = await payload.find({ collection: 'ml-models', limit: 1 })
  if (!existingModels.totalDocs) {
    await payload.create({
      collection: 'ml-models',
      data: {
        version: 'iforest-v1-baseline',
        trainedAt: new Date().toISOString(),
        sampleCount: 567,
        features: [
          'req_count',
          'uniq_paths',
          'ratio_4xx',
          'ratio_5xx',
          'ratio_404',
          'mean_bytes',
          'p95_request_time',
          'entropy_paths',
          'pct_query_strings',
          'mean_uri_len',
          'pct_post',
          'uniq_user_agents',
          'is_known_bot_ua',
          'hour_sin',
          'hour_cos',
        ],
        metrics: {
          auc: 0.9642,
          precision: 0.9412,
          recall: 0.9333,
          f1: 0.9372,
          falsePositiveRate: 0.025,
          realWindows: 67,
          syntheticWindows: 500,
        },
        active: true,
      },
    })
    console.log('+ ml-models: iforest-v1-baseline creado')
  }

  console.log('Seed completado con éxito.')
  process.exit(0)
}

await seed().catch((err) => {
  console.error('Error durante el seed:', err)
  process.exit(1)
})
