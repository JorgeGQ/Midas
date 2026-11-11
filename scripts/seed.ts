import { getPayload } from 'payload'
import config from '@payload-config'

async function seed() {
  console.log('Iniciando conexión a la base de datos...')
  const payload = await getPayload({ config })
  console.log('Conexión establecida con éxito.')

  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@midas.local').toLowerCase()
  const password = process.env.SEED_PASSWORD || 'AdminPassword123!'
  const [local, domain] = email.split('@')

  const ensure = async (collection: 'admins' | 'users', mail: string, data: Record<string, unknown>) => {
    const found = await payload.find({ collection, where: { email: { equals: mail } }, limit: 1 })
    if (found.totalDocs) {
      console.log(`= ${collection}: ${mail} ya existe`)
      return
    }
    await payload.create({ collection, data: { email: mail, password, ...data } as never })
    console.log(`+ ${collection}: ${mail} creado`)
  }

  await ensure('admins', email, {})
  await ensure('users', email, { name: 'Administrador', role: 'ADMIN', status: 'active' })
  await ensure('users', `${local}+analista@${domain}`, { name: 'Analista SOC', role: 'ANALISTA_SOC', status: 'active' })
  await ensure('users', `${local}+auditor@${domain}`, { name: 'Auditor', role: 'AUDITOR', status: 'active' })

  const hosts = (process.env.SEED_SYSTEM_HOSTS || 'demo.local').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean)
  for (const host of hosts) {
    const found = await payload.find({ collection: 'systems', where: { host: { equals: host } }, limit: 1 })
    if (found.totalDocs) {
      console.log(`= system: ${host} ya existe`)
      continue
    }
    await payload.create({
      collection: 'systems',
      data: {
        code: `SYS-${host.replace(/[^a-z0-9]/g, '').slice(0, 6).toUpperCase()}`,
        name: host,
        host,
        architecture: 'Docker + Nginx (host)',
        threshold: 0.75,
        tokenHint: 'No requerida (ingesta por logs de Nginx)',
      },
    })
    console.log(`+ system: ${host} creado`)
  }

  console.log('Seed completado con éxito.')
  process.exit(0)
}

seed().catch((err) => {
  console.error('Error durante el seed:', err)
  process.exit(1)
})
