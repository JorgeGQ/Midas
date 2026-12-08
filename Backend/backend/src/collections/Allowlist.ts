import type { CollectionConfig } from 'payload'
import { adminWrite, socRead } from '@/access/soc'
import { isIP } from 'net'

export const Allowlist: CollectionConfig = {
  slug: 'allowlist',
  admin: { useAsTitle: 'ip', group: 'Operaciones SOC' },
  access: {
    read: socRead,
    create: adminWrite,
    update: adminWrite,
    delete: adminWrite,
  },
  fields: [
    {
      name: 'ip',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !value.trim()) return 'Ingresa una IP o rango CIDR.'
        const raw = value.trim()
        if (raw.includes('/')) {
          const [addr, prefix] = raw.split('/')
          const ver = isIP(addr)
          const p = Number(prefix)
          if (ver === 4 && p >= 8 && p <= 32) return true
          if (ver === 6 && p >= 32 && p <= 128) return true
          return 'Rango CIDR no válido.'
        }
        return isIP(raw) !== 0 || 'Dirección IP no válida.'
      },
    },
    { name: 'reason', type: 'text', required: true, maxLength: 240 },
    { name: 'active', type: 'checkbox', defaultValue: true, index: true },
  ],
}
