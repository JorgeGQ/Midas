import 'server-only'
import { EventEmitter } from 'events'
import { sql } from '@payloadcms/db-postgres'
import { getPayloadClient } from '@/lib/payload'

class SocStreamBus extends EventEmitter {
  private timer: ReturnType<typeof setInterval> | null = null
  private lastSignature = ''

  constructor() {
    super()
    this.setMaxListeners(200)
  }

  public notifyUpdate(reason = 'mutation') {
    this.emit('soc-update', { reason, ts: Date.now() })
  }

  public subscribe(listener: (payload: { reason: string; ts: number }) => void): () => void {
    this.on('soc-update', listener)
    this.ensureWatcher()
    return () => {
      this.off('soc-update', listener)
      if (this.listenerCount('soc-update') === 0 && this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    }
  }

  private ensureWatcher() {
    if (this.timer) return
    // Un único watcher compartido por proceso para detectar cambios de ml-worker o midas-blocker sin abrir conexiones por cliente
    this.timer = setInterval(async () => {
      if (this.listenerCount('soc-update') === 0) return
      try {
        const payload = await getPayloadClient()
        const res = await payload.db.drizzle.execute(sql`
          SELECT
            (SELECT COALESCE(MAX("event_number"), 0) FROM "telemetry")::text || ':' ||
            (SELECT COALESCE(MAX("updated_at")::text, '') FROM "detections") || ':' ||
            (SELECT COALESCE(MAX("updated_at")::text, '') FROM "blocks") AS sig
        `)
        const sig = String((res.rows?.[0] as { sig?: string })?.sig ?? '')
        if (sig && this.lastSignature && sig !== this.lastSignature) {
          this.lastSignature = sig
          this.notifyUpdate('worker-sync')
        } else if (sig && !this.lastSignature) {
          this.lastSignature = sig
        }
      } catch {
        // Ignorar errores transitorios de red
      }
    }, 4_000)
  }
}

const globalForStream = globalThis as unknown as { __midasSocStreamBus?: SocStreamBus }
export const socStreamBus = globalForStream.__midasSocStreamBus ?? new SocStreamBus()
globalForStream.__midasSocStreamBus = socStreamBus
