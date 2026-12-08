import { assertJSON, failure, json, requireOperator, text } from '@/lib/soc-api'
import { isProtectedIp, validateBlockTargetIp } from '@/lib/ip-guard'
import { socStreamBus } from '@/lib/soc-stream'

const MAX_ACTIVE_BLOCKS = 50
const MAX_NEW_BLOCKS_PER_HOUR = 20

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    if (user.role === 'AUDITOR') throw new Error('FORBIDDEN')

    const body = (await request.json()) as Record<string, unknown>
    const operation = text(body, 'operation', 40)

    if (operation === 'propose') {
      const ip = text(body, 'ip', 64)
      const reason = text(body, 'reason', 500)
      const ttlMinutes = Math.min(1440, Math.max(5, Number(body.ttlMinutes) || 60))
      const systemId = typeof body.system === 'string' && body.system.trim() ? body.system.trim() : undefined
      const detectionId =
        typeof body.detection === 'string' && body.detection.trim() ? body.detection.trim() : undefined

      const ipCheck = validateBlockTargetIp(ip)
      if (!ipCheck.valid) {
        throw new Error(ipCheck.error || 'Dirección IP no válida.')
      }

      const allowRes = await payload.find({
        collection: 'allowlist',
        overrideAccess: false,
        user,
        where: { active: { equals: true } },
        limit: 500,
        depth: 0,
      })
      const prot = isProtectedIp(
        ip,
        allowRes.docs.map((d) => d.ip),
      )
      if (prot.protected) {
        throw new Error(prot.reason || 'La dirección IP está protegida en la allowlist.')
      }

      // Rate limit: máx. 50 bloqueos activos y 20 nuevos por hora (Etapa 5.5)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      const [activeCount, recentCount] = await Promise.all([
        payload.count({
          collection: 'blocks',
          overrideAccess: false,
          user,
          where: { status: { in: ['propuesto', 'aprobado', 'aplicado'] } },
        }),
        payload.count({
          collection: 'blocks',
          overrideAccess: false,
          user,
          where: { createdAt: { greater_than_equal: oneHourAgo } },
        }),
      ])

      if (activeCount.totalDocs >= MAX_ACTIVE_BLOCKS) {
        throw new Error(
          `Límite alcanzado: máximo ${MAX_ACTIVE_BLOCKS} bloqueos activos simultáneos.`,
        )
      }
      if (recentCount.totalDocs >= MAX_NEW_BLOCKS_PER_HOUR) {
        throw new Error(
          `Límite por hora alcanzado: máximo ${MAX_NEW_BLOCKS_PER_HOUR} propuestas de bloqueo por hora.`,
        )
      }

      const isAdmin = user.role === 'ADMIN'
      const initialStatus = isAdmin && body.autoApprove === true ? 'aprobado' : 'propuesto'
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString()

      const created = await payload.create({
        collection: 'blocks',
        overrideAccess: false,
        user,
        data: {
          ip,
          system: systemId,
          detection: detectionId,
          reason,
          ttlMinutes,
          expiresAt,
          status: initialStatus,
          requestedBy: `${user.name} (${user.role})`,
          ...(initialStatus === 'aprobado' ? { approvedBy: `${user.name} (ADMIN)` } : {}),
          auto: false,
        },
      })

      await payload.create({
        collection: 'soc-actions',
        overrideAccess: false,
        user,
        data: {
          block: created.id,
          detection: detectionId,
          action: initialStatus === 'aprobado' ? 'Bloqueo aprobado' : 'Bloqueo solicitado',
          message: `Bloqueo ${initialStatus} para ${ip} (TTL ${ttlMinutes} min): ${reason}`,
        },
      })

      socStreamBus.notifyUpdate('block')
      return json({ block: created }, 201)
    }

    if (operation === 'approve' || operation === 'reject' || operation === 'revert') {
      if (user.role !== 'ADMIN') throw new Error('FORBIDDEN')
      const blockId = text(body, 'id', 80)

      const nextStatus =
        operation === 'approve' ? 'aprobado' : operation === 'reject' ? 'rechazado' : 'revertido'
      const actionLabel =
        operation === 'approve'
          ? 'Bloqueo aprobado'
          : operation === 'reject'
            ? 'Bloqueo rechazado'
            : 'Bloqueo revertido'

      const existing = await payload.findByID({
        collection: 'blocks',
        id: blockId,
        overrideAccess: false,
        user,
        depth: 0,
      })

      const ttl = existing.ttlMinutes || 60
      const expiresAt =
        operation === 'approve'
          ? new Date(Date.now() + ttl * 60 * 1000).toISOString()
          : existing.expiresAt

      const updated = await payload.update({
        collection: 'blocks',
        id: blockId,
        overrideAccess: false,
        user,
        data: {
          status: nextStatus,
          approvedBy: `${user.name} (ADMIN)`,
          expiresAt,
        },
      })

      await payload.create({
        collection: 'soc-actions',
        overrideAccess: false,
        user,
        data: {
          block: blockId,
          detection: typeof existing.detection === 'string' ? existing.detection : undefined,
          action: actionLabel,
          message: `${actionLabel} sobre IP ${existing.ip} por ${user.name}.`,
        },
      })

      socStreamBus.notifyUpdate('block')
      return json({ block: updated })
    }

    if (operation === 'allowlist_add') {
      if (user.role !== 'ADMIN') throw new Error('FORBIDDEN')
      const ip = text(body, 'ip', 64)
      const reason = text(body, 'reason', 240)
      const entry = await payload.create({
        collection: 'allowlist',
        overrideAccess: false,
        user,
        data: { ip, reason, active: true },
      })
      return json({ allowlist: entry }, 201)
    }

    if (operation === 'allowlist_remove') {
      if (user.role !== 'ADMIN') throw new Error('FORBIDDEN')
      const id = text(body, 'id', 80)
      await payload.delete({
        collection: 'allowlist',
        id,
        overrideAccess: false,
        user,
      })
      return json({ deleted: id })
    }

    throw new Error('Operación de bloqueo no reconocida.')
  } catch (error) {
    return failure(error)
  }
}
