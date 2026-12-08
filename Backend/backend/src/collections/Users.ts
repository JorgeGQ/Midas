import type { CollectionConfig } from 'payload'
import { JWTAuthentication } from 'payload'
import { administrator, adminField, adminWrite, cms, operator, socRead } from '@/access/soc'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'name', group: 'Operaciones SOC' },
  auth: {
    tokenExpiration: 7200,
    maxLoginAttempts: 10,
    lockTime: 600000,
    strategies: [
      {
        name: 'soc-local-jwt',
        authenticate: async (args) => {
          const result = await JWTAuthentication(args)
          return result.user?.collection === 'users' ? result : { user: null }
        },
      },
    ],
  },
  access: {
    admin: ({ req }) => cms(req),
    read: socRead,
    create: adminWrite,
    update: ({ req }) =>
      administrator(req) ? true : operator(req) ? { id: { equals: req.user!.id } } : false,
    delete: () => false,
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req, operation }) => {
        if (
          operation === 'update' &&
          originalDoc?.role === 'ADMIN' &&
          ((data.role && data.role !== 'ADMIN') || data.status === 'inactive')
        ) {
          const others = await req.payload.count({
            collection: 'users',
            overrideAccess: true,
            req,
            where: {
              and: [
                { role: { equals: 'ADMIN' } },
                { status: { equals: 'active' } },
                { id: { not_equals: originalDoc.id } },
              ],
            },
          })
          if (!others.totalDocs) throw new Error('Debe existir al menos un administrador activo.')
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 100 },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'ANALISTA_SOC',
      saveToJWT: true,
      options: ['ADMIN', 'ANALISTA_SOC', 'AUDITOR'],
      access: { create: adminField, update: adminField },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      saveToJWT: true,
      options: ['active', 'inactive'],
      access: { create: adminField, update: adminField },
    },
    { name: 'emailAlerts', type: 'checkbox', defaultValue: false },
    { name: 'slackAlerts', type: 'checkbox', defaultValue: false },
    { name: 'lastAccessLabel', type: 'text', access: { create: adminField, update: adminField } },
    { name: 'activeSystem', type: 'relationship', relationTo: 'systems' },
  ],
}
