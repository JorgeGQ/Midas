import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { assertJSON, failure, json, requireOperator, text } from '@/lib/soc-api'

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    const data = await request.json()
    if (data.operation === 'select') {
      const id = text(data, 'id', 100)
      await payload.findByID({ collection: 'systems', id, user, overrideAccess: false })
      await payload.update({
        collection: 'users',
        id: user.id,
        user,
        overrideAccess: false,
        data: { activeSystem: id },
      })
      return json({ success: true })
    }
    if (user.role === 'AUDITOR') throw new Error('FORBIDDEN')
    if (data.operation === 'rotate') {
      const id = text(data, 'id', 100)
      const system = await payload.findByID({
        collection: 'systems',
        id,
        user,
        overrideAccess: false,
      })
      const prefix = system.tokenHint?.startsWith('midas_test_') ? 'midas_test_' : 'midas_live_'
      const token = `${prefix}${randomBytes(24).toString('hex')}`
      await payload.update({
        collection: 'systems',
        id,
        overrideAccess: false,
        user,
        data: {
          tokenHash: createHash('sha256').update(token).digest('hex'),
          tokenHint: `${token.slice(0, 23)}...`,
        },
      })
      return json({ success: true, token })
    }
    const threshold = Number(data.threshold)
    if (!Number.isFinite(threshold) || threshold < 0.01 || threshold > 1)
      throw new Error('El umbral debe estar entre 0.01 y 1.')
    const fields = {
      name: text(data, 'name', 100),
      host: text(data, 'host', 253).toLowerCase(),
      architecture: text(data, 'architecture', 200),
      threshold,
    }
    if (data.id) {
      await payload.update({
        collection: 'systems',
        id: text(data, 'id', 100),
        user,
        overrideAccess: false,
        data: fields,
      })
    } else {
      await payload.create({
        collection: 'systems',
        user,
        overrideAccess: false,
        data: {
          ...fields,
          code: `SYS-${randomUUID().slice(0, 6).toUpperCase()}`,
          tokenHint: 'Pendiente de emisión',
        },
      })
    }
    return json({ success: true })
  } catch (error) {
    return failure(error)
  }
}
