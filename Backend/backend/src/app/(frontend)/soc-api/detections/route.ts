import { assertJSON, failure, json, requireOperator, text } from '@/lib/soc-api'
import { socStreamBus } from '@/lib/soc-stream'

const VALID_STATUS: Record<string, 'abierta' | 'reconocida' | 'falso_positivo' | 'cerrada'> = {
  abierta: 'abierta',
  reconocida: 'reconocida',
  Reconocido: 'reconocida',
  falso_positivo: 'falso_positivo',
  'Falso positivo': 'falso_positivo',
  cerrada: 'cerrada',
  Cerrado: 'cerrada',
}

const ACTION_MAP: Record<string, 'Reconocido' | 'Falso positivo' | 'Cerrado'> = {
  reconocida: 'Reconocido',
  falso_positivo: 'Falso positivo',
  cerrada: 'Cerrado',
}

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    if (user.role === 'AUDITOR') throw new Error('FORBIDDEN')

    const body = (await request.json()) as Record<string, unknown>

    if (body.operation === 'close_all') {
      const systemId = text(body, 'system', 80)
      const open = await payload.find({
        collection: 'detections',
        overrideAccess: false,
        user,
        depth: 0,
        limit: 500,
        pagination: false,
        where: {
          and: [
            { system: { equals: systemId } },
            { status: { in: ['abierta', 'reconocida'] } },
          ],
        },
      })
      for (const det of open.docs) {
        await payload.update({
          collection: 'detections',
          id: det.id,
          overrideAccess: false,
          user,
          data: { status: 'cerrada' },
        })
        await payload.create({
          collection: 'soc-actions',
          overrideAccess: false,
          user,
          data: {
            detection: det.id,
            action: 'Cerrado',
            message: `Cierre masivo de incidentes por ${user.name}.`,
          },
        })
      }
      socStreamBus.notifyUpdate('detection')
      return json({ closed: open.docs.length })
    }

    const detectionId = text(body, 'detectionId', 80)
    const statusRaw = text(body, 'status', 40)
    const nextStatus = VALID_STATUS[statusRaw]
    if (!nextStatus) throw new Error('Estado de detección no válido.')

    const updated = await payload.update({
      collection: 'detections',
      id: detectionId,
      overrideAccess: false,
      user,
      data: { status: nextStatus },
    })

    const mappedAction = ACTION_MAP[nextStatus]
    if (mappedAction) {
      await payload.create({
        collection: 'soc-actions',
        overrideAccess: false,
        user,
        data: {
          detection: detectionId,
          action: mappedAction,
          message:
            typeof body.message === 'string' && body.message.trim()
              ? body.message.trim().slice(0, 500)
              : `Detección marcada como ${nextStatus.replace('_', ' ')} por ${user.name}.`,
        },
      })
    }

    socStreamBus.notifyUpdate('detection')
    return json({ detection: updated })
  } catch (error) {
    return failure(error)
  }
}
