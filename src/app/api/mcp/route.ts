import { requireMcpAuth } from '@better-auth/mcp'
import { createMcpHandler } from '@modelcontextprotocol/server'

import { auth } from '~/lib/auth'
import { MCP_ORGANIZATION_CLAIM, MCP_SCOPE, mcpResource } from '~/lib/mcp/config'
import { createMcpServer } from '~/server/agent-tools/adapters/mcp'
import { mcpConnectionService } from '~/server/application/mcp-connection'
import { enforceRateLimit, rateLimitedResponse } from '~/server/infrastructure/rate-limit'

/** The MCP address assistants connect to. Every request must carry a token from our login. */
export const POST = requireMcpAuth(
  auth,
  async (request, claims) => {
    const userId = claims.sub
    const organizationId = claims[MCP_ORGANIZATION_CLAIM]
    if (!userId || typeof organizationId !== 'string') return forbidden()

    const limit = await enforceRateLimit('mcp', userId)
    if (!limit.allowed) return rateLimitedResponse(limit)

    const access = await mcpConnectionService.resolveAccess(userId, organizationId)
    if (!access) return forbidden()

    const handler = createMcpHandler(() =>
      createMcpServer({ ...access, actor: { type: 'mcp', id: userId } })
    )
    return handler.fetch(request)
  },
  {
    resource: mcpResource,
    requiredScopes: [MCP_SCOPE],
    // offline_access lets the client stay connected instead of asking again every hour.
    challengeScopes: [MCP_SCOPE, 'offline_access'],
  }
)

const forbidden = (): Response =>
  Response.json(
    {
      jsonrpc: '2.0',
      error: { code: -32_000, message: 'You no longer have access to this wedding' },
      id: null,
    },
    { status: 403 }
  )
