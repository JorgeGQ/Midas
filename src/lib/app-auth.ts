import 'server-only'
import { cookies } from 'next/headers'
import { createLocalReq, logoutOperation } from 'payload'
import { getPayloadClient } from '@/lib/payload'

export function createAppAuth(collection: 'users') {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.PUBLIC_URL?.startsWith('https://')),
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7200,
  }
  async function currentUser() {
    const token = (await cookies()).get('app-session')?.value
    if (!token) return null
    const payload = await getPayloadClient()
    const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
    if (!user || user.collection !== collection || user.status !== 'active') return null
    return user
  }
  return {
    currentUser,
    async login(email: string, password: string) {
      const payload = await getPayloadClient()
      const result = await payload.login({
        collection,
        data: { email, password },
        overrideAccess: false,
      })
      if (!result.token || !result.user || result.user.status !== 'active')
        throw new Error('Credenciales inválidas o cuenta inactiva.')
      ;(await cookies()).set('app-session', result.token, cookieOptions)
      return result.user
    },
    async logout() {
      const payload = await getPayloadClient()
      const user = await currentUser()
      if (user) {
        const req = await createLocalReq({ user }, payload)
        await logoutOperation({ collection: payload.collections.users, req })
      }
      ;(await cookies()).set('app-session', '', { ...cookieOptions, maxAge: 0 })
    },
  }
}

export const appAuth = createAppAuth('users')
