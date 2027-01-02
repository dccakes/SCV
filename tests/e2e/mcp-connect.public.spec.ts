import { randomUUID } from 'node:crypto'

import {
  Client,
  type OAuthClientProvider,
  type OAuthTokens,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

/**
 * Connects the way Claude does: the official MCP client finds the login by itself, a person
 * signs in and picks a wedding in a real browser, and the client exchanges the code.
 * The only stand-in is a client stored up front, because CI should not depend on claude.ai.
 */

const BASE = 'http://localhost:3000'
const CALLBACK = 'http://127.0.0.1:49152/callback'
const PASSWORD = 'correct-horse-battery'

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})
const run = `mcp-${randomUUID().slice(0, 8)}`
const email = `${run}@example.com`
const outsider = `${run}-outsider`

class TestProvider implements OAuthClientProvider {
  authorizationUrl?: URL
  saved?: OAuthTokens
  verifier = ''
  redirectUrl = CALLBACK
  clientMetadata = { client_name: 'Test assistant', redirect_uris: [CALLBACK] }
  clientInformation = () => ({ client_id: run })
  tokens = () => this.saved
  saveTokens = (tokens: OAuthTokens) => {
    this.saved = tokens
  }
  redirectToAuthorization = (url: URL) => {
    this.authorizationUrl = url
  }
  saveCodeVerifier = (verifier: string) => {
    this.verifier = verifier
  }
  codeVerifier = () => this.verifier
}

const createWedding = async (key: string, bride: string, userId?: string) => {
  await db.organization.create({
    data: {
      id: key,
      name: key,
      slug: key,
      ...(userId ? { members: { create: { id: key, userId, role: 'owner' } } } : {}),
    },
  })
  await db.wedding.create({
    data: {
      organizationId: key,
      brideFirstName: bride,
      brideLastName: 'One',
      groomFirstName: 'Sam',
      groomLastName: 'Two',
    },
  })
}

const transportFor = (provider: OAuthClientProvider) =>
  new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`), { authProvider: provider })

/** Tries to connect without a token, so the client discovers where to send the user. */
const startConnection = async (state = 'state-1') => {
  const provider = new TestProvider()
  const transport = transportFor(provider)
  await new Client({ name: 'test', version: '1' }).connect(transport).catch(() => undefined)
  const url = provider.authorizationUrl
  if (!url) throw new Error('The client was not told where to sign in')
  url.searchParams.set('state', state)
  return { provider, transport, url }
}

// Better Auth allows 3 sign-ins every 10 seconds, so later tests reuse the first session.
let cookies: Awaited<ReturnType<BrowserContext['cookies']>> = []

const signIn = async (page: Page) => {
  await expect(page).toHaveURL(/\/auth\/sign-in/)
  await page.waitForFunction(() => document.querySelector('form')?.hasAttribute('novalidate'))
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Login' }).click()
}

const waitForCallback = async (page: Page, action: () => Promise<void>): Promise<URL> => {
  await page.route(`${CALLBACK}**`, (route) => route.fulfill({ body: 'done' }))
  const request = page.waitForRequest((candidate) => candidate.url().startsWith(CALLBACK))
  await action()
  return new URL((await request).url())
}

const approve = (page: Page, wedding: string) =>
  waitForCallback(page, async () => {
    await page.getByLabel(wedding).check()
    await page.getByRole('button', { name: 'Connect Test assistant' }).click()
  })

const overview = async (provider: OAuthClientProvider) => {
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(transportFor(provider))
  const result = await client.callTool({ name: 'get_wedding_overview', arguments: {} })
  await client.close()
  return JSON.stringify(result.content)
}

test.describe
  .serial('Connecting an assistant', () => {
    test.beforeAll(async ({ request }) => {
      const signUp = await request.post(`${BASE}/api/auth/sign-up/email`, {
        data: { email, password: PASSWORD, name: 'Robin' },
        headers: { origin: BASE },
      })
      expect(signUp.ok()).toBe(true)
      const { id } = await db.user.update({ where: { email }, data: { emailVerified: true } })
      await createWedding(`${run}-a`, 'Alex', id)
      await createWedding(`${run}-b`, 'Billie', id)
      await createWedding(outsider, 'Casey')

      // The resource row is written when the server first starts its auth.
      await request.get(`${BASE}/.well-known/oauth-protected-resource/api/mcp`)
      await db.oauthClient.create({
        data: {
          id: run,
          clientId: run,
          name: 'Test assistant',
          redirectUris: [CALLBACK],
          scopes: ['wedding', 'offline_access'],
          grantTypes: ['authorization_code', 'refresh_token'],
          responseTypes: ['code'],
          tokenEndpointAuthMethod: 'none',
          applicationType: 'native',
          requirePKCE: true,
          resourceLinks: { create: { id: run, resourceId: `${BASE}/api/mcp` } },
        },
      })
    })

    test.afterAll(async () => {
      await db.oauthClient.deleteMany({ where: { clientId: run } })
      await db.wedding.deleteMany({ where: { organizationId: { startsWith: run } } })
      await db.organization.deleteMany({ where: { id: { startsWith: run } } })
      await db.user.deleteMany({ where: { email } })
      await db.$disconnect()
    })

    test('refuses requests without a valid token and says where to sign in', async ({
      request,
    }) => {
      for (const headers of [{}, { authorization: 'Bearer not-a-token' }]) {
        const response = await request.post(`${BASE}/api/mcp`, { data: {}, headers })
        expect(response.status()).toBe(401)
        expect(response.headers()['www-authenticate']).toContain(
          '/.well-known/oauth-protected-resource/api/mcp'
        )
      }
    })

    test('signs in, picks a wedding, and only ever reaches that wedding', async ({
      page,
      request,
    }) => {
      const { provider, transport, url } = await startConnection()
      await page.goto(url.toString())
      await signIn(page)

      await expect(page.getByRole('heading')).toContainText('Connect Test assistant')
      await expect(page.getByText('an app on this computer')).toBeVisible()
      const connect = page.getByRole('button', { name: 'Connect Test assistant' })
      await expect(connect).toBeDisabled()
      cookies = await page.context().cookies()

      const callback = await approve(page, 'Billie & Sam')
      expect(callback.searchParams.get('state')).toBe('state-1')
      await transport.finishAuth(callback.searchParams)
      expect(await overview(provider)).toContain('Billie')

      // Choosing a wedding here must not switch the one open in the web app.
      const session = await db.session.findFirst({ where: { user: { email } } })
      expect(session?.activeOrganizationId).not.toBe(`${run}-b`)

      // A refreshed token stays on the same wedding.
      const before = provider.saved
      expect(before?.refresh_token).toBeTruthy()
      const metadata = await (
        await request.get(`${BASE}/.well-known/oauth-authorization-server/api/auth`)
      ).json()
      const refreshed = await request.post(metadata.token_endpoint, {
        form: {
          grant_type: 'refresh_token',
          client_id: run,
          refresh_token: before?.refresh_token ?? '',
          resource: `${BASE}/api/mcp`,
        },
      })
      expect(refreshed.status(), await refreshed.text()).toBe(200)
      provider.saved = await refreshed.json()
      expect(provider.saved?.access_token).not.toBe(before?.access_token)
      expect(await overview(provider)).toContain('Billie')

      // Reconnecting asks again, and can pick the other wedding.
      const second = await startConnection('state-2')
      await page.goto(second.url.toString())
      await second.transport.finishAuth((await approve(page, 'Alex & Sam')).searchParams)
      expect(await overview(second.provider)).toContain('Alex')
      expect(await overview(provider)).toContain('Billie')

      // Removing someone from the wedding cuts off tokens they already have.
      await db.member.delete({ where: { id: `${run}-b` } })
      await expect(overview(provider)).rejects.toThrow()
      expect(await overview(second.provider)).toContain('Alex')
    })

    test('cancelling sends the app an error and no code', async ({ page }) => {
      const { url } = await startConnection()
      await page.context().addCookies(cookies)
      await page.goto(url.toString())
      const callback = await waitForCallback(page, () =>
        page.getByRole('button', { name: 'Cancel' }).click()
      )
      expect(callback.searchParams.get('error')).toBe('access_denied')
      expect(callback.searchParams.get('code')).toBeNull()
    })

    test('a request for a fresh sign-in does not loop', async ({ page }) => {
      const { url } = await startConnection()
      url.searchParams.set('prompt', 'login')
      await page.context().addCookies(cookies)
      await page.goto(url.toString())
      const callback = await approve(page, 'Alex & Sam')
      expect(callback.searchParams.get('code')).toBeTruthy()
    })

    test('cannot approve a wedding the user does not belong to', async ({ page }) => {
      const { url } = await startConnection()
      await page.context().addCookies(cookies)
      await page.goto(url.toString())
      await page.getByLabel('Alex & Sam').check()
      await page.route('**/auth/connect**', async (route) => {
        const body = route.request().postData()
        await route.continue(body ? { postData: body.replaceAll(`${run}-a`, outsider) } : {})
      })
      await page.getByRole('button', { name: 'Connect Test assistant' }).click()
      await expect(page.getByRole('alert').first()).toBeVisible()
      const consents = await db.oauthConsent.count({ where: { referenceId: outsider } })
      expect(consents).toBe(0)
    })

    test('the approval step cannot be skipped by calling the login directly', async ({ page }) => {
      const { url } = await startConnection()
      await page.context().addCookies(cookies)
      await page.goto(url.toString())
      await expect(page.getByLabel('Alex & Sam')).toBeVisible()
      const oauth_query = new URL(page.url()).search.slice(1)
      const results = await page.evaluate(async (query) => {
        const post = async (path: string, body: object) => {
          const response = await fetch(`/api/auth/oauth2/${path}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...body, oauth_query: query }),
          })
          return response.text()
        }
        return [
          await post('continue', { postLogin: true }),
          await post('consent', { accept: true }),
        ]
      }, oauth_query)
      for (const result of results) expect(result).not.toContain('code=')
    })
  })
