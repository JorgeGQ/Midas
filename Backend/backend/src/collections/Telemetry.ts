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
  indexes: [
    { fields: ['system', 'timestamp'] },
    { fields: ['ip', 'timestamp'] },
  ],
  fields: [
    { name: 'eventNumber', type: 'number', required: true, index: true },
    { name: 'system', type: 'relationship', relationTo: 'systems', required: true, index: true },
    { name: 'timestamp', type: 'date', required: true, index: true },
    { name: 'time', type: 'text', required: true },
    { name: 'host', type: 'text', index: true },
    { name: 'ip', type: 'text', required: true, index: true },
    {
      name: 'method',
      type: 'select',
      options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'WS', 'OTHER'],
      required: true,
    },
    { name: 'endpoint', type: 'text', required: true },
    { name: 'code', type: 'number', required: true },
    { name: 'bytes', type: 'number', defaultValue: 0 },
    { name: 'requestTime', type: 'number', defaultValue: 0 },
    { name: 'userAgent', type: 'text' },
    { name: 'referer', type: 'text' },
    { name: 'ruleHits', type: 'json' },
    { name: 'mlScore', type: 'number', min: 0, max: 1 },
    { name: 'finalScore', type: 'number', min: 0, max: 1 },
    {
      name: 'severity',
      type: 'select',
      options: ['normal', 'alerta', 'critico'],
      defaultValue: 'normal',
      index: true,
    },
    { name: 'score', type: 'number', min: 0, max: 1, required: true },
    { name: 'vector', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
    { name: 'explanation', type: 'textarea' },
    { name: 'processed', type: 'checkbox', defaultValue: false, index: true },
  ],
}
