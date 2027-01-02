/**
 * Tests for Wedding Domain Router - getDetails and updateDetails procedures
 *
 * Tests the new settings-related endpoints that allow users to
 * view and update their wedding details (names, date, location).
 */

// Mock heavy ESM/generated dependencies loaded transitively by trpc.ts
jest.mock('~/lib/auth', () => ({
  auth: { api: { getSession: jest.fn().mockResolvedValue(null) } },
}))
jest.mock('~/lib/auth-permissions', () => require('~/lib/__mocks__/auth-permissions'))
jest.mock('~/server/db', () => ({ db: {} }))

jest.mock('~/server/domains/wedding')
jest.mock('~/server/application/workspace/workspace-scope', () => ({
  listMyWorkspaces: jest.fn(),
  switchWorkspace: jest.fn(),
}))
jest.mock('~/server/domains/event')

import {
  listMyWorkspaces as mockListMyWorkspaces,
  switchWorkspace,
} from '~/server/application/workspace/workspace-scope'
// We need to mock eventService at the module level
// @ts-expect-error - Importing mock from mocked module
import { eventService } from '~/server/domains/event'
import {
  mockGetById,
  mockToggleAddOn,
  mockUpdateWedding,
  mockWedding,
  resetMocks as resetWeddingMocks,
} from '~/server/domains/wedding'
import { weddingRouter } from '~/server/domains/wedding/wedding.router'

const mockListMyWorkspacesFn = mockListMyWorkspaces as jest.Mock
const mockGetByIdFn = mockGetById as jest.Mock
const mockToggleAddOnFn = mockToggleAddOn as jest.Mock
const mockUpdateWeddingFn = mockUpdateWedding as jest.Mock
const mockGetWeddingEvents = eventService.getWeddingEvents as jest.Mock
const mockCreateEvent = eventService.createEvent as jest.Mock
const mockUpdateEvent = eventService.updateEvent as jest.Mock

// ── tRPC caller helpers ──────────────────────────────────────────────────────
function makeAuthCaller(
  userId = 'user-123',
  activeWeddingId: string | null = 'wedding-123',
  role: 'owner' | 'admin' | 'member' | 'viewer' = 'owner'
) {
  const activeOrganization = { organizationId: 'org-123', role }

  return weddingRouter.createCaller({
    db: {} as never,
    auth: {
      userId,
      session: { user: { id: userId } } as never,
      activeWeddingId,
      activeOrganization,
    },
    authz: { userId, activeOrganization },
    headers: new Headers(),
  })
}

describe('weddingRouter', () => {
  beforeEach(() => {
    resetWeddingMocks()
    mockListMyWorkspacesFn.mockReset()
    mockGetWeddingEvents.mockReset()
    mockCreateEvent.mockReset()
    mockUpdateEvent.mockReset()
  })

  it('rejects a switch that the workspace service did not authorize', async () => {
    jest.mocked(switchWorkspace).mockResolvedValueOnce(null)
    await expect(
      makeAuthCaller().switchWorkspace({ organizationId: 'viewer' })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('returns the target capabilities instead of the previous role', async () => {
    jest.mocked(switchWorkspace).mockResolvedValueOnce({
      activeWeddingId: 'other',
      activeOrganization: { organizationId: 'next', role: 'member' },
    })
    const result = await makeAuthCaller().switchWorkspace({ organizationId: 'next' })
    expect(switchWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ expectedOrganizationId: 'org-123' })
    )
    expect(result.capabilities.canManageMembers).toBe(false)
    expect(result.activeWeddingId).toBe('other')
  })

  describe('listMyWorkspaces', () => {
    it('formats workspace names in the configured order and identifies the active workspace', async () => {
      mockListMyWorkspacesFn.mockResolvedValue([
        {
          organizationId: 'org-123',
          isPrimaryWedding: true,
          role: 'owner',
          weddingId: 'wedding-123',
          groomFirstName: 'John',
          groomLastName: 'Doe',
          brideFirstName: 'Jane',
          brideLastName: 'Smith',
          nameOrder: 'BRIDE_FIRST',
        },
        {
          organizationId: 'org-456',
          isPrimaryWedding: false,
          role: 'member',
          weddingId: 'wedding-456',
          groomFirstName: 'Alex',
          groomLastName: 'Jones',
          brideFirstName: 'Taylor',
          brideLastName: 'Brown',
          nameOrder: 'GROOM_FIRST',
        },
      ])

      const caller = makeAuthCaller()
      const result = await caller.listMyWorkspaces()

      expect(mockListMyWorkspacesFn).toHaveBeenCalledWith('user-123')
      expect(result[0]).toEqual({
        organizationId: 'org-123',
        displayName: 'Jane Smith & John Doe',
        isActive: true,
      })
      expect(result).toEqual([
        expect.objectContaining({
          displayName: 'Jane Smith & John Doe',
          isActive: true,
        }),
        expect.objectContaining({
          displayName: 'Alex Jones & Taylor Brown',
          isActive: false,
        }),
      ])
    })

    it('falls back to Wedding when neither partner has a name', async () => {
      mockListMyWorkspacesFn.mockResolvedValue([
        {
          organizationId: 'org-123',
          isPrimaryWedding: true,
          role: 'owner',
          weddingId: 'wedding-123',
          groomFirstName: '',
          groomLastName: '',
          brideFirstName: '',
          brideLastName: '',
          nameOrder: 'BRIDE_FIRST',
        },
      ])

      const caller = makeAuthCaller()
      const result = await caller.listMyWorkspaces()

      expect(result[0]).toEqual(
        expect.objectContaining({
          displayName: 'Wedding',
          isActive: true,
        })
      )
    })
  })

  describe('getDetails', () => {
    it('allows viewer role to read wedding details', async () => {
      mockGetByIdFn.mockResolvedValue(mockWedding)
      mockGetWeddingEvents.mockResolvedValue([])

      const caller = makeAuthCaller('user-123', 'wedding-123', 'viewer')
      await expect(caller.getDetails()).resolves.toMatchObject({ groomFirstName: 'John' })
    })

    it('should throw when active wedding is missing', async () => {
      const caller = makeAuthCaller('user-123', null)
      await expect(caller.getDetails()).rejects.toMatchObject({ code: 'PRECONDITION_FAILED' })
    })

    it('should throw when wedding lookup fails', async () => {
      mockGetByIdFn.mockRejectedValue(new Error('Wedding not found'))

      const caller = makeAuthCaller()
      await expect(caller.getDetails()).rejects.toThrow('Wedding not found')
    })

    it('should return wedding details with event date and location', async () => {
      mockGetByIdFn.mockResolvedValue(mockWedding)
      mockGetWeddingEvents.mockResolvedValue([
        { id: 'dinner', name: 'Welcome Dinner', date: new Date('2025-06-14'), venue: 'Garden' },
        {
          id: 'event-123',
          name: 'Ceremony',
          date: new Date('2025-06-15'),
          venue: 'Beach Resort',
          allowTagAlongs: false,
        },
      ])

      const caller = makeAuthCaller()
      const result = await caller.getDetails()

      expect(mockGetByIdFn).toHaveBeenCalledWith('wedding-123')

      expect(result).toEqual({
        groomFirstName: 'John',
        groomLastName: 'Doe',
        brideFirstName: 'Jane',
        brideLastName: 'Smith',
        nameOrder: 'BRIDE_FIRST',
        timeFormat: 'TWENTY_FOUR_HOUR',
        weddingDate: new Date('2025-06-15').toISOString(),
        weddingLocation: 'Beach Resort',
        primaryEventId: 'event-123',
      })
    })

    it('should return undefined date/location when no events exist', async () => {
      mockGetByIdFn.mockResolvedValue(mockWedding)
      mockGetWeddingEvents.mockResolvedValue([])

      const caller = makeAuthCaller()
      const result = await caller.getDetails()

      expect(result).toEqual({
        groomFirstName: 'John',
        groomLastName: 'Doe',
        brideFirstName: 'Jane',
        brideLastName: 'Smith',
        nameOrder: 'BRIDE_FIRST',
        timeFormat: 'TWENTY_FOUR_HOUR',
        weddingDate: undefined,
        weddingLocation: undefined,
        primaryEventId: undefined,
      })
    })
  })

  describe('updateDetails', () => {
    const validInput = {
      groomFirstName: 'John',
      groomLastName: 'Doe',
      brideFirstName: 'Jane',
      brideLastName: 'Smith',
    }

    it('should throw when active wedding is missing', async () => {
      const caller = makeAuthCaller('user-123', null)
      await expect(caller.updateDetails(validInput)).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
      })
    })

    it('should propagate service errors', async () => {
      mockUpdateWeddingFn.mockRejectedValue(new Error('Wedding not found'))
      const caller = makeAuthCaller()
      await expect(caller.updateDetails(validInput)).rejects.toThrow('Wedding not found')
    })

    it('should update wedding names only', async () => {
      mockUpdateWeddingFn.mockResolvedValue(mockWedding)

      const caller = makeAuthCaller()
      const result = await caller.updateDetails(validInput)

      expect(result).toEqual({ success: true })
      expect(mockUpdateWeddingFn).toHaveBeenCalledWith({
        ctx: expect.objectContaining({ userId: 'user-123' }),
        weddingId: mockWedding.id,
        data: {
          groomFirstName: 'John',
          groomLastName: 'Doe',
          brideFirstName: 'Jane',
          brideLastName: 'Smith',
        },
      })
      expect(mockGetWeddingEvents).not.toHaveBeenCalled()
      expect(mockCreateEvent).not.toHaveBeenCalled()
      expect(mockUpdateEvent).not.toHaveBeenCalled()
    })

    it('updates the wedding display preferences', async () => {
      mockUpdateWeddingFn.mockResolvedValue(mockWedding)

      const caller = makeAuthCaller()
      await expect(
        caller.updateDetails({
          ...validInput,
          nameOrder: 'GROOM_FIRST',
          timeFormat: 'TWELVE_HOUR',
        })
      ).resolves.toEqual({ success: true })

      expect(mockUpdateWeddingFn).toHaveBeenCalledWith({
        ctx: expect.objectContaining({ userId: 'user-123' }),
        weddingId: mockWedding.id,
        data: {
          ...validInput,
          nameOrder: 'GROOM_FIRST',
          timeFormat: 'TWELVE_HOUR',
        },
      })
    })

    it('forwards only edited fields for the active wedding', async () => {
      const caller = makeAuthCaller('user-123', 'wedding-456')
      await caller.updateDetails({ timeFormat: 'TWELVE_HOUR' })
      expect(mockUpdateWeddingFn).toHaveBeenCalledWith({
        ctx: expect.objectContaining({ userId: 'user-123' }),
        weddingId: 'wedding-456',
        data: { timeFormat: 'TWELVE_HOUR' },
      })
    })

    it.each([
      {},
      { nameOrder: 'OTHER' },
      { timeFormat: 'OTHER' },
    ])('rejects an empty or invalid patch %j before writing', async (input) => {
      const caller = makeAuthCaller()
      // @ts-expect-error Exercise invalid input from an untyped client.
      await expect(caller.updateDetails(input)).rejects.toMatchObject({ code: 'BAD_REQUEST' })
      expect(mockUpdateWeddingFn).not.toHaveBeenCalled()
    })

    it('should reject invalid input (empty names)', async () => {
      const caller = makeAuthCaller()

      await expect(
        caller.updateDetails({
          groomFirstName: '',
          groomLastName: 'Doe',
          brideFirstName: 'Jane',
          brideLastName: 'Smith',
        })
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    })
  })

  describe('getActive', () => {
    it('allows viewer role to read the active wedding', async () => {
      mockGetByIdFn.mockResolvedValue(mockWedding)

      const caller = makeAuthCaller('user-123', 'wedding-123', 'viewer')
      await expect(caller.getActive()).resolves.toEqual(mockWedding)
    })
  })

  describe('toggleAddOn', () => {
    it('throws when active wedding is missing', async () => {
      const caller = makeAuthCaller('user-123', null)

      await expect(
        caller.toggleAddOn({ addOn: 'website_builder', enabled: true })
      ).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
      })
    })

    it('adds the requested add-on to the active wedding', async () => {
      mockToggleAddOnFn.mockResolvedValue({
        ...mockWedding,
        enabledAddOns: ['website_builder'],
      })

      const caller = makeAuthCaller()
      const result = await caller.toggleAddOn({
        addOn: 'website_builder',
        enabled: true,
      })

      expect(result.enabledAddOns).toEqual(['website_builder'])
      expect(mockToggleAddOnFn).toHaveBeenCalledWith({
        ctx: expect.objectContaining({ userId: 'user-123' }),
        weddingId: 'wedding-123',
        addOn: 'website_builder',
        enabled: true,
      })
    })

    it('removes the requested add-on from the active wedding', async () => {
      mockToggleAddOnFn.mockResolvedValue({
        ...mockWedding,
        enabledAddOns: [],
      })

      const caller = makeAuthCaller()
      const result = await caller.toggleAddOn({
        addOn: 'website_builder',
        enabled: false,
      })

      expect(result.enabledAddOns).toEqual([])
      expect(mockToggleAddOnFn).toHaveBeenCalledWith({
        ctx: expect.objectContaining({ userId: 'user-123' }),
        weddingId: 'wedding-123',
        addOn: 'website_builder',
        enabled: false,
      })
    })
  })

  describe('getByUserId', () => {
    it('allows viewer role to read the wedding for their user', async () => {
      const caller = makeAuthCaller('user-123', 'wedding-123', 'viewer')
      await expect(caller.getByUserId()).resolves.not.toThrow
    })

    it('should require an active wedding', async () => {
      const caller = makeAuthCaller('user-123', null)
      await expect(caller.getByUserId()).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
      })
    })

    it('should return the active wedding rather than the user primary wedding', async () => {
      mockGetByIdFn.mockResolvedValue(mockWedding)
      const caller = makeAuthCaller('user-123', 'active-wedding-456')

      await expect(caller.getByUserId()).resolves.toEqual(mockWedding)
      expect(mockGetByIdFn).toHaveBeenCalledWith('active-wedding-456')
    })
  })

  describe('getWorkspace', () => {
    it('returns canonical workspace payload for owner role', async () => {
      const caller = makeAuthCaller('user-123', 'wedding-123', 'owner')

      await expect(caller.getWorkspace()).resolves.toEqual({
        organizationId: 'org-123',
        weddingId: 'wedding-123',
        role: 'owner',
        capabilities: {
          canInviteMembers: true,
          canManageMembers: true,
          canSendInvites: true,
          canViewPlanning: true,
          canEditPlanning: true,
        },
      })
    })

    it('returns read-only capabilities for viewer role', async () => {
      const caller = makeAuthCaller('user-123', 'wedding-123', 'viewer')

      await expect(caller.getWorkspace()).resolves.toEqual({
        organizationId: 'org-123',
        weddingId: 'wedding-123',
        role: 'viewer',
        capabilities: {
          canInviteMembers: false,
          canManageMembers: false,
          canSendInvites: false,
          canViewPlanning: true,
          canEditPlanning: false,
        },
      })
    })
  })
})
