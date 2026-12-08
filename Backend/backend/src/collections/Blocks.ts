import type { CollectionConfig } from 'payload'
import { adminField, administrator, socRead, socWrite } from '@/access/soc'
import { isProtectedIp, validateBlockTargetIp } from '@/lib/ip-guard'

export const Blocks: CollectionConfig = {
  slug: 'blocks',
  admin: { useAsTitle: 'ip', group: 'Operaciones SOC' },
  access: {
    // ANALISTA_SOC puede proponer (create); solo ADMIN puede actualizar estado (aprobar/rechazar/revertir); AUDITOR solo lee
    read: socRead,
    create: socWrite,
    update: ({ req }) => administrator(req),
    delete: () => false,
  },
  indexes: [
    { fields: ['ip', 'status'] },
    { fields: ['status', 'expiresAt'] },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, req, operation }) => {
        if (!data) return data
        if (operation === 'create' && typeof data.ip === 'string') {
          const check = validateBlockTargetIp(data.ip)
          if (!check.valid) {
            throw new Error(check.error || 'Dirección IP no válida.')
          }
          const allowRes = await req.payload.find({
            collection: 'allowlist',
            where: { active: { equals: true } },
            overrideAccess: true,
            limit: 500,
            depth: 0,
          })
          const entries = allowRes.docs.map((d) => d.ip)
          const prot = isProtectedIp(data.ip, entries)
          if (prot.protected) {
            throw new Error(prot.reason || 'La dirección IP está protegida en la allowlist.')
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'ip',
      type: 'text',
      required: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string') return 'La dirección IP es obligatoria.'
        const res = validateBlockTargetIp(value)
        return res.valid || (res.error ?? 'Dirección IP no válida.')
      },
    },
    { name: 'system', type: 'relationship', relationTo: 'systems', index: true },
    { name: 'detection', type: 'relationship', relationTo: 'detections' },
    { name: 'reason', type: 'textarea', required: true, maxLength: 500 },
    {
      name: 'ttlMinutes',
      type: 'number',
      required: true,
      defaultValue: 60,
      min: 5,
      max: 1440,
    },
    { name: 'expiresAt', type: 'date', index: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'propuesto',
      options: ['propuesto', 'aprobado', 'aplicado', 'expirado', 'revertido', 'rechazado', 'error'],
      index: true,
      access: {
        create: adminField,
        update: adminField,
      },
    },
    { name: 'requestedBy', type: 'text', required: true },
    {
      name: 'approvedBy',
      type: 'text',
      access: { create: adminField, update: adminField },
    },
    {
      name: 'appliedAt',
      type: 'date',
      access: { create: adminField, update: adminField },
    },
    {
      name: 'auto',
      type: 'checkbox',
      defaultValue: false,
      access: { create: adminField, update: adminField },
    },
  ],
}
