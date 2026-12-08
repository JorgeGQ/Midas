import { assertJSON, failure, json, requireOperator, text } from '@/lib/soc-api'

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const { user, payload } = await requireOperator()
    if (user.role !== 'ADMIN') throw new Error('FORBIDDEN')
    const data = await request.json()
    const name = text(data, 'name', 100)
    const email = text(data, 'email', 254).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Introduce un correo válido.')
    if (!['ADMIN', 'ANALISTA_SOC', 'AUDITOR'].includes(data.role)) throw new Error('Rol inválido.')
    if (typeof data.emailAlerts !== 'boolean' || typeof data.slackAlerts !== 'boolean')
      throw new Error('Revisa la suscripción a alertas.')
    const fields = {
      name,
      email,
      role: data.role as 'ADMIN' | 'ANALISTA_SOC' | 'AUDITOR',
      emailAlerts: data.emailAlerts,
      slackAlerts: data.slackAlerts,
    }
    if (data.id) {
      await payload.update({
        collection: 'users',
        id: text(data, 'id', 100),
        overrideAccess: false,
        user,
        data: fields,
      })
    } else {
      const password = text(data, 'password', 128)
      if (password.length < 12)
        throw new Error('La contraseña inicial debe tener al menos 12 caracteres.')
      await payload.create({
        collection: 'users',
        overrideAccess: false,
        user,
        data: { ...fields, password, status: 'active' },
      })
    }
    return json({ success: true })
  } catch (error) {
    return failure(error)
  }
}
