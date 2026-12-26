/** @jest-environment node */
const mockContinue = jest.fn()
const mockConsent = jest.fn()
jest.mock('~/lib/auth', () => ({
  auth: {
    api: {
      oauth2Continue: (input: unknown) => mockContinue(input),
      oauth2Consent: (input: unknown) => mockConsent(input),
    },
  },
}))
jest.mock('better-auth', () => ({
  APIError: class APIError extends Error {
    constructor(public statusCode: number) {
      super()
    }
  },
}))
jest.mock('next/headers', () => ({ headers: async () => new Headers({ cookie: 'session=1' }) }))
jest.mock('~/lib/app-base-url', () => ({ appBaseUrl: 'https://example.com' }))
const mockLogError = jest.fn()
jest.mock('~/lib/observability/logger', () => ({
  logger: { error: (...args: unknown[]) => mockLogError(...args) },
}))

import { APIError } from 'better-auth'

import { respondToConnection } from '~/app/auth/connect/actions'
import { getWeddingChoice } from '~/lib/mcp/wedding-choice'

const APP = 'https://claude.ai/api/mcp/auth_callback?code=1'
const httpError = (status: number) => new (APIError as unknown as new (s: number) => Error)(status)

describe('respondToConnection', () => {
  it('stores approval on a first connection, for the chosen wedding', async () => {
    mockContinue.mockResolvedValue({ url: '/auth/connect?signed=2' })
    mockConsent.mockImplementation(async () => {
      expect(getWeddingChoice()).toBe('o')
      return { url: APP }
    })

    expect(await respondToConnection({ query: 'signed=1', organizationId: 'o' })).toEqual({
      url: APP,
    })
    expect(mockConsent).toHaveBeenCalledWith(
      expect.objectContaining({ body: { accept: true, oauth_query: 'signed=2' } })
    )
  })

  it('goes straight back to the app when this wedding was approved before', async () => {
    mockContinue.mockResolvedValue({ url: APP })
    expect(await respondToConnection({ query: 'q', organizationId: 'o' })).toEqual({ url: APP })
    expect(mockConsent).not.toHaveBeenCalled()
  })

  it('cancels without choosing a wedding', async () => {
    mockConsent.mockResolvedValue({ url: 'https://claude.ai/?error=access_denied' })
    await respondToConnection({ query: 'q', organizationId: null })
    expect(mockContinue).not.toHaveBeenCalled()
    expect(mockConsent).toHaveBeenCalledWith(
      expect.objectContaining({ body: { accept: false, oauth_query: 'q' } })
    )
  })

  it.each([
    { query: '', organizationId: 'o' },
    { query: 'q', organizationId: '' },
  ])('refuses bad input %j', async (input) => {
    expect(await respondToConnection(input)).toHaveProperty('error')
    expect(mockContinue).not.toHaveBeenCalled()
  })

  it('explains a refused request, and logs only real failures', async () => {
    mockContinue.mockRejectedValueOnce(httpError(403))
    expect(await respondToConnection({ query: 'q', organizationId: 'o' })).toEqual({
      error: expect.stringContaining('no longer valid'),
    })
    expect(mockLogError).not.toHaveBeenCalled()

    mockContinue.mockRejectedValueOnce(new Error('database down'))
    expect(await respondToConnection({ query: 'q', organizationId: 'o' })).toEqual({
      error: expect.stringContaining('went wrong'),
    })
    expect(mockLogError).toHaveBeenCalled()
  })
})
