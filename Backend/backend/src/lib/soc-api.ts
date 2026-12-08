import 'server-only'
import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })

export async function requireOperator() {
  const user = await appAuth.currentUser()
  if (!user) throw new Error('UNAUTHORIZED')
  return { user, payload: await getPayloadClient() }
}

export function assertJSON(request: Request) {
  if (!request.headers.get('content-type')?.includes('application/json'))
    throw new Error('Solicitud no válida.')
  const origin = request.headers.get('origin')
  const allowed = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.PUBLIC_URL,
    `http://${request.headers.get('host')}`,
    `https://${request.headers.get('host')}`,
  ]
    .filter(Boolean)
    .map((value) => new URL(value!).origin)
  if (origin && !allowed.includes(origin)) throw new Error('Origen no permitido.')
}

export function text(data: Record<string, unknown>, name: string, max: number) {
  const value = data[name]
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new Error(`El campo ${name} es obligatorio (máximo ${max} caracteres).`)
  return value.trim()
}

export function failure(error: unknown) {
  const message = error instanceof Error ? error.message : 'No se pudo completar la operación.'
  if (message === 'UNAUTHORIZED') return json({ error: 'Inicia sesión para continuar.' }, 401)
  if (message === 'FORBIDDEN')
    return json({ error: 'Tu rol no tiene permisos para esta operación.' }, 403)
  return json(
    {
      error:
        message.includes('following field') || message.includes('unique')
          ? 'Revisa los campos: el dominio o correo puede estar registrado.'
          : message,
    },
    400,
  )
}

export const publicUser = (user: {
  id: string
  name: string
  email: string
  role: string
  status: string
  emailAlerts?: boolean | null
  slackAlerts?: boolean | null
  lastAccessLabel?: string | null
  activeSystem?: unknown
}) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  emailAlerts: Boolean(user.emailAlerts),
  slackAlerts: Boolean(user.slackAlerts),
  lastAccessLabel: user.lastAccessLabel ?? 'Sin accesos registrados',
  activeSystem: typeof user.activeSystem === 'string' ? user.activeSystem : null,
})
