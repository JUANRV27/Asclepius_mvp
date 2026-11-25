import 'server-only'

import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload, JWTAuthentication, type Payload } from 'payload'

const COOKIE_NAME = 'app-session'

function ensureLocalJWTStrategy(payload: Payload) {
  if (!payload.authStrategies.some((strategy) => strategy.name === 'local-jwt')) {
    payload.authStrategies.push({
      name: 'local-jwt',
      authenticate: JWTAuthentication,
    })
  }
}

export function createAppAuth(appUserCollection: 'users') {
  return {
    async getCurrentUser() {
      const token = (await cookies()).get(COOKIE_NAME)?.value
      if (!token) return null

      const payload = await getPayload({ config })
      ensureLocalJWTStrategy(payload)

      const authHeaders = new Headers({
        Authorization: `JWT ${token}`,
        DisableAutologin: 'true',
      })
      const { user } = await payload.auth({ headers: authHeaders })
      if (!user || user.collection !== appUserCollection) return null

      return user
    },

    async login(email: string, password: string) {
      const payload = await getPayload({ config })
      ensureLocalJWTStrategy(payload)

      const result = await payload.login({
        collection: appUserCollection,
        data: { email, password },
      })

      if (!result.token) throw new Error('No se pudo iniciar la sesión.')

      ;(await cookies()).set(COOKIE_NAME, result.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
      })

      return result.user
    },

    async logout() {
      ;(await cookies()).delete(COOKIE_NAME)
    },
  }
}

export const appAuth = createAppAuth('users')

export async function getCurrentAppUser() {
  return appAuth.getCurrentUser()
}

export async function loginAppUser(email: string, password: string) {
  return appAuth.login(email, password)
}

export async function logoutAppUser() {
  return appAuth.logout()
}
