import { appAuth } from '@/lib/app-auth'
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
      return json({ user: publicUser(user) })
    } catch {
      return json(
        { error: 'Correo o contraseña incorrectos. Verifica que tu cuenta esté activa.' },
        401,
      )
    }
  } catch (error) {
    return failure(error)
  }
}
