/** @jest-environment node */

import { betterAuth } from 'better-auth'

import { env } from '~/env'

const baseURL = 'http://localhost:3000'

function signOut(origin: string) {
  return new Request(`${baseURL}/api/auth/sign-out`, {
    method: 'POST',
    // A cookie triggers origin validation without requiring a real session.
    headers: { origin, cookie: 'theme=light', 'content-type': 'application/json' },
    body: JSON.stringify({ callbackURL: `${origin}/dashboard` }),
  })
}

describe('trusted auth origins', () => {
  let handler: (request: Request) => Promise<Response>
  let resolveTrustedOrigins: typeof import('~/lib/auth').resolveTrustedOrigins

  beforeAll(async () => {
    // Pin the static app origin before auth loads, even when .env uses port 3001.
    const appURL = jest.replaceProperty(env, 'NEXT_PUBLIC_APP_URL', baseURL)
    const authModule = await import('~/lib/auth')
    appURL.restore()
    resolveTrustedOrigins = authModule.resolveTrustedOrigins
    const auth = betterAuth({
      baseURL,
      secret: 'test-only-secret-for-checking-browser-origins',
      trustedOrigins: authModule.auth.options.trustedOrigins,
      plugins: authModule.auth.options.plugins.filter(({ id }) => id === 'expo'),
      // Better Auth skips origin checks by default under Jest.
      advanced: { disableOriginCheck: false },
      logger: { disabled: true },
    })
    handler = auth.handler
  })

  beforeEach(() => {
    // Better Auth also reads this allowlist directly on each request.
    jest.replaceProperty(process, 'env', { ...process.env, BETTER_AUTH_TRUSTED_ORIGINS: '' })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([
    'http://localhost:3001',
    'https://127.0.0.1:3001',
    'http://[::1]:3001',
  ])('should accept the browser origin and callback at %s in development', async (origin) => {
    jest.replaceProperty(env, 'NODE_ENV', 'development')
    const response = await handler(signOut(origin))
    expect(await response.json()).toEqual({ success: true })
    expect(response.status).toBe(200)
  })

  it.each([
    'production',
    'test',
  ] as const)('should reject unconfigured localhost ports in %s', async (mode) => {
    jest.replaceProperty(env, 'NODE_ENV', mode)
    const response = await handler(signOut('http://localhost:3001'))
    expect(await response.json()).toMatchObject({ code: 'INVALID_ORIGIN' })
    expect(response.status).toBe(403)
  })

  it('should still accept configured origins in production', async () => {
    jest.replaceProperty(env, 'NODE_ENV', 'production')
    const response = await handler(signOut('https://oswp.carvallo.io'))
    expect(response.status).toBe(200)
  })

  // The Android app has no browser Origin, so its auth client names its URL scheme instead.
  function signOutFromApp(expoOrigin: string) {
    return new Request(`${baseURL}/api/auth/sign-out`, {
      method: 'POST',
      headers: {
        'expo-origin': expoOrigin,
        cookie: 'theme=light',
        'content-type': 'application/json',
      },
      body: '{}',
    })
  }

  it('should accept the mobile app in production', async () => {
    jest.replaceProperty(env, 'NODE_ENV', 'production')
    const response = await handler(signOutFromApp('oswp://'))
    expect(response.status).toBe(200)
  })

  it.each([
    'otherapp://',
    'exp://192.168.1.2:8081',
  ])('should reject the app scheme %s in production', async (origin) => {
    jest.replaceProperty(env, 'NODE_ENV', 'production')
    const response = await handler(signOutFromApp(origin))
    expect(response.status).toBe(403)
  })

  it.each([
    'https://preview.example.com',
    'http://localhost.example.com',
    'http://[::2]:3001',
    'null',
    'invalid',
    'ftp://localhost:3001',
    'http://localhost:3001/path',
  ])('should keep only static origins for %s in development', (origin) => {
    jest.replaceProperty(env, 'NODE_ENV', 'development')
    expect(resolveTrustedOrigins(signOut(origin))).toEqual(resolveTrustedOrigins())
  })

  it('should not infer trust from the request URL when Origin is missing', () => {
    jest.replaceProperty(env, 'NODE_ENV', 'development')
    const request = new Request('http://localhost:3001/api/auth/sign-out')
    expect(resolveTrustedOrigins(request)).toEqual(resolveTrustedOrigins())
  })
})
