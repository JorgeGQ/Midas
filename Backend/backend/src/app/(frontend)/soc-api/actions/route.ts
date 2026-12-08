import { assertJSON, failure, json, requireOperator, text } from '@/lib/soc-api'

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    if (user.role === 'AUDITOR') throw new Error('FORBIDDEN')
    const data = await request.json()
    const event = text(data, 'event', 100)
    const action = text(data, 'action', 40)
    if (
      ![
        'Reconocido',
        'Falso positivo',
        'Cerrado',
        'Bloqueo solicitado',
        'Reenvío solicitado',
        'Nota',
      ].includes(action)
    )
      throw new Error('Acción inválida.')
    const message = text(data, 'message', 2000)
    await payload.findByID({ collection: 'telemetry', id: event, overrideAccess: false, user })
    const result = await payload.create({
      collection: 'soc-actions',
      overrideAccess: false,
      user,
      data: { event, action: action as 'Nota', message },
    })
    return json({ success: true, action: result })
  } catch (error) {
    return failure(error)
  }
}
