/** @jest-environment node */
jest.mock('@better-auth/mcp', () => ({ mcp: jest.fn() }))
jest.mock('@better-auth/cimd', () => ({ cimd: jest.fn() }))
jest.mock('@better-auth/cimd/node', () => ({ fetchClientMetadataResource: jest.fn() }))
jest.mock('better-auth/plugins', () => ({ jwt: jest.fn() }))
jest.mock('better-auth', () => ({ APIError: class APIError extends Error {} }))
jest.mock('~/lib/app-base-url', () => ({ appBaseUrl: 'https://example.com' }))

const mockResolveAccess = jest.fn()
jest.mock('~/server/application/mcp-connection', () => ({
  mcpConnectionService: { resolveAccess: (...args: unknown[]) => mockResolveAccess(...args) },
}))

import { cimd } from '@better-auth/cimd'
import { mcp } from '@better-auth/mcp'

import '~/lib/mcp/auth-plugins'
import { withWeddingChoice } from '~/lib/mcp/wedding-choice'

type LoginOptions = {
  allowDynamicClientRegistration?: boolean
  customAccessTokenClaims: (input: { referenceId: string }) => object
  postLogin: {
    shouldRedirect: () => boolean
    consentReferenceId: (input: { user: { id: string } }) => Promise<string>
  }
}
type ClientOptions = { isMetadataDocumentUrlAllowed: (url: string) => boolean }

const options = jest.mocked(mcp).mock.calls[0]?.[0] as unknown as LoginOptions
const cimdOptions = jest.mocked(cimd).mock.calls[0]?.[0] as unknown as ClientOptions
const reference = () => options.postLogin.consentReferenceId({ user: { id: 'u' } })

describe('MCP login', () => {
  it('asks for a wedding until one has been chosen in this request', async () => {
    expect(options.postLogin.shouldRedirect()).toBe(true)
    await withWeddingChoice('o', async () => {
      expect(options.postLogin.shouldRedirect()).toBe(false)
    })
    expect(options.postLogin.shouldRedirect()).toBe(true)
  })

  it('ties the approval and the token to the chosen wedding', async () => {
    mockResolveAccess.mockResolvedValue({ weddingId: 'w' })
    expect(await withWeddingChoice('o', reference)).toBe('o')
    expect(mockResolveAccess).toHaveBeenCalledWith('u', 'o')
    expect(options.customAccessTokenClaims({ referenceId: 'o' })).toEqual({ organization_id: 'o' })
  })

  it('refuses when no wedding was chosen, or it is not theirs', async () => {
    await expect(reference()).rejects.toThrow()
    expect(mockResolveAccess).not.toHaveBeenCalled()

    mockResolveAccess.mockResolvedValue(null)
    await expect(withWeddingChoice('other', reference)).rejects.toThrow()
  })

  it('does not let apps register themselves, and only accepts allowed ones', () => {
    expect(options.allowDynamicClientRegistration).toBeUndefined()
    expect(cimdOptions.isMetadataDocumentUrlAllowed('https://claude.ai/x')).toBe(true)
    expect(cimdOptions.isMetadataDocumentUrlAllowed('https://evil.example/x')).toBe(false)
  })
})
