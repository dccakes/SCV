/**
 * Tests for Guest Domain Service
 */

// Must mock before importing the service
jest.mock('~/server/authz/permission-checker', () => ({
  requirePermission: jest.fn(),
}))

jest.mock('~/server/domains/guest/guest.repository')

import { requirePermission } from '~/server/authz/permission-checker'
// @ts-expect-error - Importing mock functions from mocked module
import {
  GuestRepository,
  mockCreate,
  mockDelete,
  mockDeleteMany,
  mockFindByHouseholdIdWithInvitations,
  mockFindById,
  mockFindByIdWithInvitations,
  mockFindByWeddingId,
  mockGuest,
  mockGuestWithInvitations,
  mockTagsBelongToWedding,
  mockUpdate,
  mockUpdateTags,
  mockUpsert,
  resetMocks,
} from '~/server/domains/guest/guest.repository'
import { GuestService } from '~/server/domains/guest/guest.service'

// Create typed aliases for mocked functions
const mockFindByWeddingIdFn = mockFindByWeddingId as jest.Mock
const mockFindByHouseholdIdWithInvitationsFn = mockFindByHouseholdIdWithInvitations as jest.Mock
const mockFindByIdFn = mockFindById as jest.Mock
const mockFindByIdWithInvitationsFn = mockFindByIdWithInvitations as jest.Mock
const mockCreateFn = mockCreate as jest.Mock
const mockUpsertFn = mockUpsert as jest.Mock
const mockUpdateFn = mockUpdate as jest.Mock
const mockDeleteFn = mockDelete as jest.Mock
const mockDeleteManyFn = mockDeleteMany as jest.Mock
const mockTagsBelongToWeddingFn = mockTagsBelongToWedding as jest.Mock
const mockUpdateTagsFn = mockUpdateTags as jest.Mock
const mockRequirePermission = requirePermission as jest.Mock

describe('GuestService', () => {
  let guestService: GuestService
  const actorContext = {
    userId: 'actor-1',
    activeOrganization: null,
  }

  beforeEach(() => {
    resetMocks()
    mockRequirePermission.mockReset()
    mockRequirePermission.mockReturnValue({ organizationId: 'org-1', role: 'admin' })
    const mockRepository = new GuestRepository({})
    guestService = new GuestService(mockRepository)
  })

  describe('getAllByWeddingId', () => {
    it('should return guests for valid weddingId', async () => {
      mockFindByWeddingIdFn.mockResolvedValue([mockGuest])

      const result = await guestService.getAllByWeddingId('wedding-123')

      expect(result).toEqual([mockGuest])
      expect(mockFindByWeddingIdFn).toHaveBeenCalledWith('wedding-123')
    })

    it('should return undefined when weddingId is null', async () => {
      const result = await guestService.getAllByWeddingId(null)

      expect(result).toBeUndefined()
      expect(mockFindByWeddingIdFn).not.toHaveBeenCalled()
    })
  })

  describe('getAllByHouseholdId', () => {
    it('should return guests with invitations for household', async () => {
      mockFindByHouseholdIdWithInvitationsFn.mockResolvedValue([mockGuestWithInvitations])

      const result = await guestService.getAllByHouseholdId('household-123')

      expect(result).toEqual([mockGuestWithInvitations])
      expect(mockFindByHouseholdIdWithInvitationsFn).toHaveBeenCalledWith('household-123')
    })
  })

  describe('getById', () => {
    it('should return a guest when found', async () => {
      mockFindByIdFn.mockResolvedValue(mockGuest)

      const result = await guestService.getById(1)

      expect(result).toEqual(mockGuest)
      expect(mockFindByIdFn).toHaveBeenCalledWith(1)
    })

    it('should return null when guest not found', async () => {
      mockFindByIdFn.mockResolvedValue(null)

      const result = await guestService.getById(999)

      expect(result).toBeNull()
    })
  })

  describe('getByIdWithInvitations', () => {
    it('should return guest with invitations', async () => {
      mockFindByIdWithInvitationsFn.mockResolvedValue(mockGuestWithInvitations)

      const result = await guestService.getByIdWithInvitations(1)

      expect(result).toEqual(mockGuestWithInvitations)
      expect(mockFindByIdWithInvitationsFn).toHaveBeenCalledWith(1)
    })
  })

  describe('createGuest', () => {
    it('should reject create when actor lacks guest create permission', async () => {
      mockRequirePermission.mockImplementation(() => {
        throw new Error('forbidden')
      })

      await expect(
        guestService.createGuest(
          actorContext as never,
          'wedding-123' as never,
          {
            firstName: 'John',
            lastName: 'Doe',
            householdId: 'household-123',
          } as never
        )
      ).rejects.toThrow('forbidden')
    })

    it('should create a guest successfully', async () => {
      mockCreateFn.mockResolvedValue(mockGuest)

      const result = await guestService.createGuest(actorContext, 'wedding-123', {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        householdId: 'household-123',
        isPrimaryContact: true,
      })

      expect(result).toEqual(mockGuest)
      expect(mockCreateFn).toHaveBeenCalledWith({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        householdId: 'household-123',
        weddingId: 'wedding-123',
        isPrimaryContact: true,
      })
    })
  })

  describe('createGuestWithInvitations', () => {
    it('should create a guest with invitations', async () => {
      mockCreateFn.mockResolvedValue(mockGuest)

      const result = await guestService.createGuestWithInvitations(actorContext, 'wedding-123', {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        householdId: 'household-123',
        isPrimaryContact: true,
        invitations: [
          { eventId: 'event-123', rsvp: 'Attending' },
          { eventId: 'event-456', rsvp: 'Invited' },
        ],
      })

      expect(result).toEqual(mockGuest)
      expect(mockCreateFn).toHaveBeenCalledWith({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '+1234567890',
        householdId: 'household-123',
        weddingId: 'wedding-123',
        isPrimaryContact: true,
        invitations: [
          { eventId: 'event-123', rsvp: 'Attending', weddingId: 'wedding-123' },
          { eventId: 'event-456', rsvp: 'Invited', weddingId: 'wedding-123' },
        ],
      })
    })
  })

  describe('upsertGuest', () => {
    it('should upsert an existing guest', async () => {
      mockUpsertFn.mockResolvedValue(mockGuest)

      const result = await guestService.upsertGuest(actorContext, 'wedding-123', {
        guestId: 1,
        firstName: 'John',
        lastName: 'Doe',
        householdId: 'household-123',
      })

      expect(result).toEqual(mockGuest)
    })

    it('should create a new guest when guestId is undefined', async () => {
      mockUpsertFn.mockResolvedValue(mockGuest)

      await guestService.upsertGuest(actorContext, 'wedding-123', {
        firstName: 'New',
        lastName: 'Guest',
        householdId: 'household-123',
      })

      expect(mockUpsertFn).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({
          firstName: 'New',
          lastName: 'Guest',
        }),
        undefined
      )
    })
  })

  describe('updateGuest', () => {
    it('should update a guest', async () => {
      const updatedGuest = { ...mockGuest, firstName: 'Jane' }
      mockFindByIdFn.mockResolvedValue(mockGuest)
      mockUpdateFn.mockResolvedValue(updatedGuest)

      const result = await guestService.updateGuest(actorContext, 'wedding-123', 1, {
        firstName: 'Jane',
      })

      expect(result.firstName).toBe('Jane')
      expect(mockFindByIdFn).toHaveBeenCalledWith(1)
      expect(mockUpdateFn).toHaveBeenCalledWith(1, { firstName: 'Jane' })
    })

    it('should reject updates for guests outside the wedding scope', async () => {
      mockFindByIdFn.mockResolvedValue({ ...mockGuest, weddingId: 'wedding-999' })

      await expect(
        guestService.updateGuest(actorContext, 'wedding-123', 1, { firstName: 'Jane' })
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })

      expect(mockUpdateFn).not.toHaveBeenCalled()
    })
  })

  describe('updateGuestTags', () => {
    it("should save tags from the guest's wedding", async () => {
      mockFindByIdFn.mockResolvedValue(mockGuest)
      mockTagsBelongToWeddingFn.mockResolvedValue(true)

      await guestService.updateGuestTags(actorContext, 'wedding-123', 1, ['tag-1'])

      expect(mockTagsBelongToWeddingFn).toHaveBeenCalledWith(['tag-1'], 'wedding-123')
      expect(mockUpdateTagsFn).toHaveBeenCalledWith(1, ['tag-1'])
    })

    it('should reject tags from another wedding and keep the current ones', async () => {
      mockFindByIdFn.mockResolvedValue(mockGuest)
      mockTagsBelongToWeddingFn.mockResolvedValue(false)

      await expect(
        guestService.updateGuestTags(actorContext, 'wedding-123', 1, ['other-tag'])
      ).rejects.toMatchObject({ kind: 'NOT_FOUND' })

      expect(mockUpdateTagsFn).not.toHaveBeenCalled()
    })
  })

  describe('deleteGuest', () => {
    it('should delete a guest', async () => {
      mockFindByIdFn.mockResolvedValue(mockGuest)
      mockDeleteFn.mockResolvedValue(mockGuest)

      const result = await guestService.deleteGuest(actorContext, 'wedding-123', 1)

      expect(result).toEqual(mockGuest)
      expect(mockFindByIdFn).toHaveBeenCalledWith(1)
      expect(mockDeleteFn).toHaveBeenCalledWith(1)
    })
  })

  describe('deleteGuests', () => {
    it('should delete multiple guests', async () => {
      mockFindByIdFn.mockResolvedValue(mockGuest)
      mockDeleteManyFn.mockResolvedValue({ count: 3 })

      const result = await guestService.deleteGuests(actorContext, 'wedding-123', [1, 2, 3])

      expect(result).toEqual({ count: 3 })
      expect(mockFindByIdFn).toHaveBeenCalledTimes(3)
      expect(mockDeleteManyFn).toHaveBeenCalledWith([1, 2, 3])
    })
  })
})
