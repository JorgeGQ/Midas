import type { CollectionConfig } from 'payload'
import { cms, socRead, socWrite, writer } from '@/access/soc'

export const Systems: CollectionConfig = {
  slug: 'systems',
  admin: { useAsTitle: 'name', group: 'Operaciones SOC' },
  access: { read: socRead, create: socWrite, update: socWrite, delete: () => false },
  fields: [
    { name: 'code', type: 'text', required: true, unique: true },
    { name: 'name', type: 'text', required: true, maxLength: 100 },
    {
      name: 'host',
      type: 'text',
      required: true,
      unique: true,
      validate: (value: unknown) =>
        (typeof value === 'string' &&
          /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(value)) ||
        'Introduce un dominio válido, sin protocolo ni ruta.',
    },
    { name: 'architecture', type: 'text', required: true, maxLength: 200 },
    { name: 'threshold', type: 'number', required: true, min: 0.01, max: 1, defaultValue: 0.85 },
    {
      name: 'thresholdLabel',
      type: 'select',
      defaultValue: 'Crítico',
      options: ['Crítico', 'Alerta'],
    },
    {
      name: 'tokenHint',
      type: 'text',
      access: { create: ({ req }) => writer(req), update: ({ req }) => writer(req) },
    },
    {
      name: 'tokenHash',
      type: 'text',
      hidden: true,
      access: {
        read: () => false,
        create: ({ req }) => writer(req),
        update: ({ req }) => writer(req),
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'waiting',
      options: ['online', 'waiting'],
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'lastSeen',
      type: 'date',
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'eventCount',
      type: 'number',
      defaultValue: 0,
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'normalCount',
      type: 'number',
      defaultValue: 0,
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'anomalyCount',
      type: 'number',
      defaultValue: 0,
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'dbLatency',
      type: 'number',
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
    {
      name: 'wsLatency',
      type: 'number',
      access: { create: ({ req }) => cms(req), update: ({ req }) => cms(req) },
    },
  ],
}
