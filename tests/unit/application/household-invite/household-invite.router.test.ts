import { TRPCError } from '@trpc/server'

jest.mock('lib/auth', () => ({
  auth: { api: { getSession: jest.fn().mockResolvedValue(null) } },
}))

jest.mock('server/db', () => ({ db: {} }))

jest.mock('~/env', () => ({ env: {} }))

jest.mock('~/server/application/household-invite', () => ({
  householdInviteService: { generateInviteLink: jest.fn() },
}))

import { env } from '~/env'
import { householdInviteService } from '~/server/application/household-invite'
import { householdInviteRouter } from '~/server/application/household-invite/household-invite.router'

const mockGenerateInviteLink = householdInviteService.generateInviteLink as jest.Mock
const mockEnv = env as { NEXT_PUBLIC_APP_URL?: string }

const activeOrganization = { organizationId: 'org-123', role: 'owner' }

const callerWith = (headers: HeadersInit, activeWeddingId: string | null = 'wedding-123') =>
  householdInviteRouter.createCaller({
    auth: {
      session: { user: { id: 'user-123' } },
      activeOrganization,
      activeWeddingId,
      userId: 'user-123',
    },
    db: {} as never,
    headers: new Headers(headers),
  } as never)

describe('householdInviteRouter.generateLink', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    delete mockEnv.NEXT_PUBLIC_APP_URL
    mockGenerateInviteLink.mockResolvedValue({ url: 'https://example.test/invite' })
  })

  it('should generate the link for the active wedding using the configured app URL', async () => {
    mockEnv.NEXT_PUBLIC_APP_URL = 'https://app.oswp.test'

    const result = await callerWith({ host: 'ignored.test' }).generateLink({ householdId: 'hh-1' })

    expect(result).toEqual({ url: 'https://example.test/invite' })
    expect(mockGenerateInviteLink).toHaveBeenCalledWith(
      { userId: 'user-123', activeOrganization },
      'wedding-123',
      { householdId: 'hh-1', baseUrl: 'https://app.oswp.test' }
    )
  })

  it('should build the base URL from forwarded host and protocol when no app URL is set', async () => {
    await callerWith({
      'x-forwarded-host': 'couple.test',
      'x-forwarded-proto': 'https',
    }).generateLink({ householdId: 'hh-1' })

    expect(mockGenerateInviteLink.mock.calls[0][2].baseUrl).toBe('https://couple.test')
  })

  it('should default to http for a plain host header', async () => {
    await callerWith({ host: 'localhost:4000' }).generateLink({ householdId: 'hh-1' })

    expect(mockGenerateInviteLink.mock.calls[0][2].baseUrl).toBe('http://localhost:4000')
  })

  it('should fall back to the origin header, then localhost', async () => {
    await callerWith({ origin: 'https://origin.test' }).generateLink({ householdId: 'hh-1' })
    await callerWith({}).generateLink({ householdId: 'hh-2' })

    expect(mockGenerateInviteLink.mock.calls[0][2].baseUrl).toBe('https://origin.test')
    expect(mockGenerateInviteLink.mock.calls[1][2].baseUrl).toBe('http://localhost:3000')
  })

  it('should reject when the user has no active wedding', async () => {
    await expect(callerWith({}, null).generateLink({ householdId: 'hh-1' })).rejects.toThrow(
      TRPCError
    )
    expect(mockGenerateInviteLink).not.toHaveBeenCalled()
  })
})
