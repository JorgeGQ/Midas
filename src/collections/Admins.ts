import type { Access, CollectionConfig } from 'payload'

const isPayloadAdmin: Access = ({ req }) => req.user?.collection === 'admins'

/** Editores del panel /admin (CMS). Los operadores del SOC viven en `users`. */
export const Admins: CollectionConfig = {
  slug: 'admins',
  access: {
    create: isPayloadAdmin,
    delete: isPayloadAdmin,
    read: isPayloadAdmin,
    update: isPayloadAdmin,
  },
  admin: { useAsTitle: 'email' },
  auth: { maxLoginAttempts: 10, lockTime: 600000 },
  fields: [],
}
