import type { CollectionConfig } from 'payload'
import { cms, socRead } from '@/access/soc'

export const Telemetry: CollectionConfig = {
  slug: 'telemetry',
  admin: { useAsTitle: 'endpoint', group: 'Operaciones SOC' },
  access: {
    read: socRead,
    create: ({ req }) => cms(req),
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'eventNumber', type: 'number', required: true },
    { name: 'system', type: 'relationship', relationTo: 'systems', required: true },
    { name: 'time', type: 'text', required: true },
    { name: 'ip', type: 'text', required: true },
    { name: 'method', type: 'select', options: ['POST', 'GET', 'WS'], required: true },
    { name: 'endpoint', type: 'text', required: true },
    { name: 'code', type: 'number', required: true },
    { name: 'score', type: 'number', min: 0, max: 1, required: true },
    { name: 'vector', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
  ],
}
