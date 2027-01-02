/** @jest-environment node */
const mockClaims = jest.fn()
jest.mock('@better-auth/mcp', () => ({
  // Token checks belong to Better Auth and are covered in the browser tests.
  requireMcpAuth: jest.fn(
    (_auth: unknown, handler: (request: Request, claims: unknown) => Promise<Response>) =>
      (request: Request) =>
        handler(request, mockClaims())
  ),
}))
jest.mock('~/lib/auth', () => ({ auth: {} }))
jest.mock('~/lib/app-base-url', () => ({ appBaseUrl: 'https://example.com' }))

const mockResolveAccess = jest.fn()
jest.mock('~/server/application/mcp-connection', () => ({
  mcpConnectionService: { resolveAccess: (...args: unknown[]) => mockResolveAccess(...args) },
}))

const mockEnforce = jest.fn()
jest.mock('~/server/infrastructure/rate-limit', () => ({
  enforceRateLimit: (...args: unknown[]) => mockEnforce(...args),
  rateLimitedResponse: () => new Response(null, { status: 429 }),
}))

const mockCreateServer = jest.fn()
jest.mock('~/server/agent-tools/adapters/mcp', () => ({
  createMcpServer: (...args: unknown[]) => mockCreateServer(...args),
}))
jest.mock('@modelcontextprotocol/server', () => ({
  createMcpHandler: (create: () => unknown) => ({
    fetch: async () => {
      create()
      return new Response('ok')
    },
  }),
}))

import { requireMcpAuth } from '@better-auth/mcp'

import { POST } from '~/app/api/mcp/route'

const options = jest.mocked(requireMcpAuth).mock.calls[0]?.[2]

const call = () => POST(new Request('https://example.com/api/mcp', { method: 'POST' }))
const access = { authz: { userId: 'u' }, weddingId: 'w' }

describe('POST /api/mcp', () => {
  beforeEach(() => {
    mockClaims.mockReturnValue({ sub: 'u', organization_id: 'o' })
    mockEnforce.mockResolvedValue({ allowed: true })
    mockResolveAccess.mockResolvedValue(access)
  })

  it('acts as the signed-in user inside the wedding they approved', async () => {
    expect((await call()).status).toBe(200)
    expect(mockResolveAccess).toHaveBeenCalledWith('u', 'o')
    expect(mockCreateServer).toHaveBeenCalledWith({ ...access, actor: { type: 'mcp', id: 'u' } })
  })

  it('refuses someone who no longer belongs to the wedding', async () => {
    mockResolveAccess.mockResolvedValue(null)
    expect((await call()).status).toBe(403)
    expect(mockCreateServer).not.toHaveBeenCalled()
  })

  it.each([
    { sub: 'u' },
    { organization_id: 'o' },
    { sub: 'u', organization_id: 5 },
  ])('refuses a token without a user and wedding: %j', async (claims) => {
    mockClaims.mockReturnValue(claims)
    expect((await call()).status).toBe(403)
    expect(mockResolveAccess).not.toHaveBeenCalled()
  })

  it('limits requests per user', async () => {
    mockEnforce.mockResolvedValue({ allowed: false })
    expect((await call()).status).toBe(429)
    expect(mockEnforce).toHaveBeenCalledWith('mcp', 'u')
    expect(mockCreateServer).not.toHaveBeenCalled()
  })
})

it('only accepts tokens issued for this address', () => {
  expect(options).toMatchObject({
    resource: 'https://example.com/api/mcp',
    requiredScopes: ['wedding'],
  })
})
