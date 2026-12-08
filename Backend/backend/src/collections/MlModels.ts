import type { CollectionConfig } from 'payload'
import { adminWrite, socRead } from '@/access/soc'

export const MlModels: CollectionConfig = {
  slug: 'ml-models',
  admin: { useAsTitle: 'version', group: 'Operaciones SOC' },
  access: {
    read: socRead,
    create: adminWrite,
    update: adminWrite,
    delete: () => false,
  },
  fields: [
    { name: 'version', type: 'text', required: true, unique: true, index: true },
    { name: 'trainedAt', type: 'date', required: true, index: true },
    { name: 'sampleCount', type: 'number', required: true },
    { name: 'features', type: 'json' },
    { name: 'metrics', type: 'json' },
    { name: 'active', type: 'checkbox', defaultValue: true, index: true },
  ],
}
