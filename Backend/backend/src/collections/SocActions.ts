import type { CollectionConfig } from 'payload'
import { socRead, socWrite } from '@/access/soc'

export const SocActions: CollectionConfig = {
  slug: 'soc-actions',
  admin: { useAsTitle: 'message', group: 'Operaciones SOC' },
  access: { read: socRead, create: socWrite, update: () => false, delete: () => false },
  hooks: {
    beforeChange: [
      ({ data, req }) => {
        if (req.user?.collection === 'users') data.operator = req.user.id
        return data
      },
    ],
  },
  fields: [
    { name: 'event', type: 'relationship', relationTo: 'telemetry' },
    { name: 'detection', type: 'relationship', relationTo: 'detections' },
    { name: 'block', type: 'relationship', relationTo: 'blocks' },
    {
      name: 'operator',
      type: 'relationship',
      relationTo: 'users',
      access: { create: () => false, update: () => false },
    },
    {
      name: 'action',
      type: 'select',
      options: [
        'Reconocido',
        'Falso positivo',
        'Cerrado',
        'Bloqueo solicitado',
        'Bloqueo aprobado',
        'Bloqueo rechazado',
        'Bloqueo revertido',
        'Reenvío solicitado',
        'Nota',
      ],
      required: true,
    },
    { name: 'message', type: 'textarea', required: true, maxLength: 2000 },
  ],
}
