import { requireOperator } from '@/lib/soc-api'
import { socStreamBus } from '@/lib/soc-stream'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    await requireOperator()
  } catch {
    return Response.json({ error: 'Inicia sesión para continuar.' }, { status: 401 })
  }

  const encoder = new TextEncoder()
  let cleanup: (() => void) | null = null

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          )
        } catch {
          // Stream cerrado
        }
      }

      send('connected', { status: 'ok', ts: Date.now() })

      const unsubscribe = socStreamBus.subscribe((payload) => {
        send('soc-update', payload)
      })

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat ${Date.now()}\n\n`))
        } catch {
          clearInterval(heartbeat)
        }
      }, 15_000)

      cleanup = () => {
        clearInterval(heartbeat)
        unsubscribe()
      }

      request.signal.addEventListener('abort', () => {
        if (cleanup) cleanup()
        try {
          controller.close()
        } catch {}
      })
    },
    cancel() {
      if (cleanup) cleanup()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-cache, no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
