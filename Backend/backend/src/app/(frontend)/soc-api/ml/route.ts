import { assertJSON, failure, json, requireOperator } from '@/lib/soc-api'

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    if (user.role !== 'ADMIN') throw new Error('FORBIDDEN')

    const workerUrl = process.env.ML_WORKER_URL || 'http://ml-worker:8000'
    let workerResult: Record<string, unknown> | null = null

    try {
      const res = await fetch(`${workerUrl}/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(30_000),
      })
      if (res.ok) {
        workerResult = (await res.json()) as Record<string, unknown>
      }
    } catch {
      // Si el contenedor ml-worker no está accesible en desarrollo local, consultar el último modelo registrado
    }

    const latestModels = await payload.find({
      collection: 'ml-models',
      overrideAccess: false,
      user,
      limit: 5,
      sort: '-trainedAt',
      depth: 0,
    })

    return json({
      trained: Boolean(workerResult),
      worker: workerResult,
      models: latestModels.docs,
    })
  } catch (error) {
    return failure(error)
  }
}
