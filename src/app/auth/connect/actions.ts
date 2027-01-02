'use server'

import { APIError } from 'better-auth'
import { headers } from 'next/headers'
import { z } from 'zod'

import { auth } from '~/lib/auth'
import { MCP_CONNECT_PATH } from '~/lib/mcp/config'
import { withWeddingChoice } from '~/lib/mcp/wedding-choice'
import { logger } from '~/lib/observability/logger'

export type ConnectResult = { url: string } | { error: string }

const EXPIRED = 'This request is no longer valid. Go back to the app and connect again.'
const FAILED = 'Something went wrong. Please try again.'

const inputSchema = z.object({
  query: z.string().min(1).max(8000),
  /** Null means the user pressed Cancel. */
  organizationId: z.string().min(1).nullable(),
})

// The OAuth plugins are cast to BetterAuthPlugin, so their endpoints are not on `auth.api`.
type OauthApi = {
  oauth2Continue: (input: {
    headers: Headers
    body: { postLogin: true; oauth_query: string }
  }) => Promise<{ url: string }>
  oauth2Consent: (input: {
    headers: Headers
    body: { accept: boolean; oauth_query: string }
  }) => Promise<{ url: string }>
}

/** Approves or cancels the connection, then returns where to send the browser. */
export async function respondToConnection(
  input: z.input<typeof inputSchema>
): Promise<ConnectResult> {
  const parsed = inputSchema.safeParse(input)
  if (!parsed.success) return { error: EXPIRED }

  const { query, organizationId } = parsed.data
  const api = auth.api as unknown as OauthApi
  const requestHeaders = new Headers(await headers())
  const consent = (oauthQuery: string, accept: boolean) =>
    api.oauth2Consent({ headers: requestHeaders, body: { accept, oauth_query: oauthQuery } })

  try {
    if (organizationId === null) return { url: (await consent(query, false)).url }

    return await withWeddingChoice(organizationId, async () => {
      const next = await api.oauth2Continue({
        headers: requestHeaders,
        body: { postLogin: true, oauth_query: query },
      })
      // A first connection still needs its approval stored. Reconnecting does not.
      const [path, consentQuery] = next.url.split('?')
      if (path !== MCP_CONNECT_PATH || !consentQuery) return { url: next.url }
      return { url: (await consent(consentQuery, true)).url }
    })
  } catch (error) {
    if (error instanceof APIError && error.statusCode < 500) return { error: EXPIRED }
    logger.error('MCP connection failed', { component: 'mcp-connect' }, error)
    return { error: FAILED }
  }
}
