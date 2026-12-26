/** Settings shared by the MCP login (auth.ts), its approval page and the /api/mcp route. */

import { appBaseUrl } from '~/lib/app-base-url'

export const MCP_PATH = '/api/mcp'
export const MCP_CONNECT_PATH = '/auth/connect'

/** The address clients connect to. Access tokens only work for exactly this value. */
export const mcpResource = new URL(MCP_PATH, appBaseUrl).toString()

/** Lets a client read and change planning data, within the user's own role. */
export const MCP_SCOPE = 'wedding'

/** Access token claim naming the organization of the wedding chosen when connecting. */
export const MCP_ORGANIZATION_CLAIM = 'organization_id'

/**
 * Only apps that publish their identity here can connect. Covers Claude on the web,
 * desktop and mobile, and Claude Code. Add an origin to allow another assistant.
 */
const ALLOWED_CLIENT_ORIGINS: ReadonlySet<string> = new Set(['https://claude.ai'])

export const isAllowedClientId = (clientId: string): boolean =>
  URL.canParse(clientId) && ALLOWED_CLIENT_ORIGINS.has(new URL(clientId).origin)

/** OAuth needs HTTPS, except on this machine. Elsewhere the rest of the app must still start. */
export const isMcpAvailable = (baseUrl: string): boolean => {
  const { protocol, hostname } = new URL(baseUrl)
  return protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
}
