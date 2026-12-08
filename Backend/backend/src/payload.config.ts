import path from 'path'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { es } from '@payloadcms/translations/languages/es'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import { Admins } from './collections/Admins'
import { Media } from './collections/Media'
import { Users } from './collections/Users'
import { Systems } from './collections/Systems'
import { Telemetry } from './collections/Telemetry'
import { SocActions } from './collections/SocActions'
import { Allowlist } from './collections/Allowlist'
import { Detections } from './collections/Detections'
import { Blocks } from './collections/Blocks'
import { Notifications } from './collections/Notifications'
import { MlModels } from './collections/MlModels'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const required = (name: string) => {
  const value = process.env[name]
  if (!value && process.env.NEXT_PHASE !== 'phase-production-build')
    throw new Error(`Falta la variable de entorno ${name} (revisa .env.example).`)
  return value ?? ''
}

export default buildConfig({
  admin: {
    user: Admins.slug,
    importMap: { baseDir: path.resolve(dirname) },
  },
  i18n: {
    fallbackLanguage: 'es',
    supportedLanguages: { es },
  },
  collections: [
    Admins,
    Media,
    Users,
    Systems,
    Telemetry,
    SocActions,
    Allowlist,
    Detections,
    Blocks,
    Notifications,
    MlModels,
  ],
  editor: lexicalEditor(),
  secret: required('PAYLOAD_SECRET'),
  db: postgresAdapter({
    idType: 'uuid',
    pool: {
      connectionString: required('DATABASE_URI'),
      max: 10,
      connectionTimeoutMillis: 5_000,
    },
    // En desarrollo Payload sincroniza el esquema; en producción se usan migraciones.
    push: process.env.NODE_ENV !== 'production',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
