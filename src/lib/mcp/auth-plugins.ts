import { cimd } from '@better-auth/cimd'
import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { mcp } from '@better-auth/mcp'
import { APIError, type BetterAuthPlugin } from 'better-auth'
import { jwt } from 'better-auth/plugins'

import {
  isAllowedClientId,
  MCP_CONNECT_PATH,
  MCP_ORGANIZATION_CLAIM,
  MCP_SCOPE,
  mcpResource,
} from '~/lib/mcp/config'
import { getWeddingChoice } from '~/lib/mcp/wedding-choice'
import { mcpConnectionService } from '~/server/application/mcp-connection'

/** Lets assistants such as Claude sign a user in and act on one wedding they choose. */
export const mcpAuthPlugins = [
  jwt({ disableSettingJwtHeader: true }),
  mcp({
    resource: mcpResource,
    // One page handles every step. It sends signed-out visitors to sign in first.
    loginPage: MCP_CONNECT_PATH,
    consentPage: MCP_CONNECT_PATH,
    scopes: [MCP_SCOPE, 'offline_access'],
    grantTypes: ['authorization_code', 'refresh_token'],
    // Long enough to create an account and wait for the emailed code.
    signedQueryExpiresIn: 30 * 60,
    // Hosted Claude refreshes everyone's tokens from a few shared addresses.
    rateLimit: { token: { window: 60, max: 300 } },
    postLogin: {
      page: MCP_CONNECT_PATH,
      // Always ask, even when reconnecting, so a connection never lands on a wedding
      // the user did not pick.
      shouldRedirect: () => getWeddingChoice() === undefined,
      consentReferenceId: async ({ user }) => {
        const organizationId = getWeddingChoice()
        const access =
          organizationId && (await mcpConnectionService.resolveAccess(user.id, organizationId))
        if (!access) {
          throw new APIError('FORBIDDEN', { message: 'Choose a wedding you belong to' })
        }
        return organizationId
      },
    },
    customAccessTokenClaims: ({ referenceId }) => ({ [MCP_ORGANIZATION_CLAIM]: referenceId }),
  }),
  cimd({
    fetchClientMetadataResource,
    metadataProfile: 'mcp-2026-07-28',
    isMetadataDocumentUrlAllowed: isAllowedClientId,
  }),
] as unknown as BetterAuthPlugin[]
