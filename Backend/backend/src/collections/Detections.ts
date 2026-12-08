import type { CollectionConfig } from 'payload'
import { socRead, socWrite } from '@/access/soc'

export const Detections: CollectionConfig = {
  slug: 'detections',
  admin: { useAsTitle: 'explanation', group: 'Operaciones SOC' },
  access: {
    read: socRead,
    create: socWrite,
    update: socWrite,
    delete: () => false,
  },
  indexes: [
    { fields: ['system', 'windowStart'] },
    { fields: ['ip', 'system'] },
  ],
  fields: [
    { name: 'system', type: 'relationship', relationTo: 'systems', required: true, index: true },
    { name: 'ip', type: 'text', required: true, index: true },
    { name: 'windowStart', type: 'date', required: true, index: true },
    { name: 'windowEnd', type: 'date', required: true },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'rule',
      options: ['rule', 'ml', 'both'],
      index: true,
    },
    { name: 'ruleIds', type: 'json' },
    { name: 'mlScore', type: 'number', min: 0, max: 1 },
    { name: 'finalScore', type: 'number', required: true, min: 0, max: 1, index: true },
    {
      name: 'severity',
      type: 'select',
      required: true,
      defaultValue: 'alerta',
      options: ['normal', 'alerta', 'critico'],
      index: true,
    },
    { name: 'explanation', type: 'textarea', required: true },
    { name: 'eventCount', type: 'number', required: true, defaultValue: 1 },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'abierta',
      options: ['abierta', 'reconocida', 'falso_positivo', 'cerrada'],
      index: true,
    },
  ],
}
