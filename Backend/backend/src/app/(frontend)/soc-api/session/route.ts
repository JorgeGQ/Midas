import { appAuth } from '@/lib/app-auth'
import { getPayloadClient } from '@/lib/payload'
import { assertJSON, failure, json, publicUser, text } from '@/lib/soc-api'

export async function GET() {
  try {
    const user = await appAuth.currentUser()
    return json({ user: user ? publicUser(user) : null })
  } catch {
    return json({ error: 'No fue posible verificar la sesión.' }, 503)
  }
}

export async function POST(request: Request) {
  try {
    assertJSON(request)
    const data = await request.json()
    if (data.operation === 'logout') {
      await appAuth.logout()
      return json({ success: true })
    }
    const email = text(data, 'email', 254).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return json({ error: 'Introduce un correo válido.' }, 400)
    const password = text(data, 'password', 128)
    try {
      const user = await appAuth.login(email, password)
      const clientIp =
        request.headers.get('cf-connecting-ip') ||
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        request.headers.get('x-real-ip') ||
        '127.0.0.1'
      const accessLabel = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · IP ${clientIp}`
      try {
        const payload = await getPayloadClient()
        // overrideAccess: true documentado (Regla 3): registro interno de auditoría de último acceso tras autenticar credenciales
        await payload.update({
          collection: 'users',
          id: user.id,
          overrideAccess: true,
          data: { lastAccessLabel: accessLabel },
        })
        user.lastAccessLabel = accessLabel
      } catch {}
      return json({ user: publicUser(user) })
    } catch (error) {
      if (error && typeof error === 'object' && 'payloadInitError' in error)
        return json({ error: 'No hay conexión con la base de datos. Inténtalo de nuevo.' }, 503)
      return json(
        { error: 'Correo o contraseña incorrectos. Verifica que tu cuenta esté activa.' },
        401,
      )
    }
  } catch (error) {
    return failure(error)
  }
}
