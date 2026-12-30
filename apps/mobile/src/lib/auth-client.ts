import { expoClient } from '@better-auth/expo/client'
import { createAuthClient } from 'better-auth/react'
import * as SecureStore from 'expo-secure-store'

import { API_URL } from '@/lib/api-url'

export const authClient = createAuthClient({
  baseURL: API_URL,
  // The server trusts this scheme (see MOBILE_APP_ORIGIN in src/lib/auth.ts).
  plugins: [expoClient({ scheme: 'oswp', storagePrefix: 'oswp', storage: SecureStore })],
})

export const authHeaders = async (): Promise<Record<string, string>> => {
  const cookie = await authClient.getCookie()
  return cookie ? { Cookie: cookie } : {}
}
