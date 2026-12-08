import type { CollectionConfig } from 'payload'
import { cms, socRead } from '@/access/soc'

export const Notifications: CollectionConfig = {
  slug: 'notifications',
  admin: { useAsTitle: 'subject', group: 'Operaciones SOC' },
  access: {
    read: socRead,
    create: ({ req }) => cms(req),
    update: () => false,
    delete: () => false,
  },
  indexes: [{ fields: ['system', 'sentAt'] }],
  fields: [
    { name: 'detection', type: 'relationship', relationTo: 'detections' },
    { name: 'system', type: 'relationship', relationTo: 'systems', index: true },
    { name: 'ip', type: 'text', index: true },
    { name: 'recipient', type: 'text', required: true },
    {
      name: 'channel',
      type: 'select',
      required: true,
      defaultValue: 'email',
      options: ['email', 'slack'],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'sent',
      options: ['sent', 'error', 'skipped'],
      index: true,
    },
    { name: 'subject', type: 'text', required: true },
    { name: 'error', type: 'textarea' },
    { name: 'sentAt', type: 'date', required: true, index: true },
  ],
}
