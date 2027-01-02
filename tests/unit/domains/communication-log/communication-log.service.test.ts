/**
 * Tests for Communication Log Domain Service
 *
 * Covers:
 * - Timeline assembly from notes, invitations, and gifts
 * - Wedding-scoped authorization on reads
 * - Manual note CRUD with authorization
 * - Timeline sorting (newest first)
 */

import { TRPCError } from '@trpc/server'

jest.mock('~/server/authz/permission-checker', () => ({
  requirePermission: jest.fn(),
}))

import { requirePermission } from '~/server/authz/permission-checker'
import { CommunicationLogRepository } from '~/server/domains/communication-log/communication-log.repository'
import { CommunicationLogService } from '~/server/domains/communication-log/communication-log.service'

const mockRequirePermission = requirePermission as jest.Mock

// Mock repository
const mockFindByHouseholdId = jest.fn()
const mockCreate = jest.fn()
const mockDelete = jest.fn()
const mockBelongsToWedding = jest.fn()

const mockRepository = {
  findByHouseholdId: mockFindByHouseholdId,
  create: mockCreate,
  delete: mockDelete,
  belongsToWedding: mockBelongsToWedding,
}

// Mock PrismaClient
const mockHouseholdFindFirst = jest.fn()
const mockInvitationFindMany = jest.fn()
const mockGiftFindMany = jest.fn()

const mockDb = {
  household: { findFirst: mockHouseholdFindFirst },
  invitation: { findMany: mockInvitationFindMany },
  gift: { findMany: mockGiftFindMany },
}

const actorContext = {
  userId: 'actor-1',
  activeOrganization: { organizationId: 'org-1', role: 'owner' },
}

describe('CommunicationLogService', () => {
  let service: CommunicationLogService

  beforeEach(() => {
    jest.resetAllMocks()
    mockRequirePermission.mockReturnValue(undefined)
    service = new CommunicationLogService(mockRepository as never, mockDb as never)
  })

  describe('getTimelineForHousehold', () => {
    it('rejects if household does not belong to wedding', async () => {
      mockHouseholdFindFirst.mockResolvedValue(null)

      await expect(
        service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-wrong')
      ).rejects.toThrow(TRPCError)

      await expect(
        service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-wrong')
      ).rejects.toThrow('Household does not belong to your wedding')
    })

    it('returns empty array when household has no activity', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockInvitationFindMany.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result).toEqual([])
    })

    it('merges notes, invitations, RSVPs, and thank-yous into a sorted timeline', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })

      // Note created at day 3
      mockFindByHouseholdId.mockResolvedValue([
        {
          id: 'note-1',
          householdId: 'household-1',
          weddingId: 'wedding-1',
          message: 'Called to follow up',
          actorType: 'couple',
          createdAt: new Date('2026-01-03'),
        },
      ])

      // Invitation sent day 1, RSVP received day 4
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Attending',
          sentAt: new Date('2026-01-01'),
          submittedAt: new Date('2026-01-04'),
          event: { name: 'Reception' },
          guest: { firstName: 'John', lastName: 'Smith' },
        },
      ])

      // Thank you sent day 5
      mockGiftFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          thankYouSentAt: new Date('2026-01-05'),
          event: { name: 'Reception' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result).toHaveLength(4)

      // Sorted newest first
      expect(result[0].type).toBe('THANK_YOU_SENT')
      expect(result[1].type).toBe('RSVP_RECEIVED')
      expect(result[2].type).toBe('NOTE')
      expect(result[3].type).toBe('INVITATION_SENT')
    })

    it('includes RSVP_RECEIVED only when submittedAt is set', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      // A manual status change alone does not record a submission.
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Attending',
          sentAt: new Date('2026-01-01'),
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result).toHaveLength(1)
      expect(result[0].type).toBe('INVITATION_SENT')
    })

    it.each(['Not Invited', 'Invited'])('omits an old RSVP after a reset to %s', async (rsvp) => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp,
          sentAt: new Date('2026-01-01'),
          submittedAt: new Date('2026-01-02'),
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result.map((entry) => entry.type)).toEqual(['INVITATION_SENT'])
    })

    it('formats RSVP_RECEIVED message with guest name and status', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Declined',
          sentAt: new Date('2026-01-01'),
          submittedAt: new Date('2026-01-02'),
          event: { name: 'Reception' },
          guest: { firstName: 'Bob', lastName: 'Jones' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      const rsvpEntry = result.find((e) => e.type === 'RSVP_RECEIVED')
      expect(rsvpEntry).toBeDefined()
      if (!rsvpEntry) {
        throw new Error('Expected RSVP_RECEIVED entry to be present')
      }
      expect(rsvpEntry.message).toBe("Bob Jones RSVP'd Declined for Reception")
    })

    it('omits INVITATION_SENT when the invitation was never marked sent', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      // Status says Invited, but nobody recorded a send
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt: null,
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result).toEqual([])
    })

    it('dates INVITATION_SENT by sentAt', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      const sentAt = new Date('2026-03-15T10:00:00.000Z')
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt,
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result).toHaveLength(1)
      expect(result[0]).toMatchObject({
        type: 'INVITATION_SENT',
        message: 'Invitation sent for Ceremony',
        date: sentAt,
        eventId: 'event-1',
      })
    })

    it('logs one INVITATION_SENT per event when the household was marked sent together', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      const sentAt = new Date('2026-03-15T10:00:00.000Z')
      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt,
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt: new Date(sentAt),
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'John', lastName: 'Doe' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(result.filter((e) => e.type === 'INVITATION_SENT')).toHaveLength(1)
    })

    it('logs separate INVITATION_SENT entries when one event was marked sent at different times', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      mockInvitationFindMany.mockResolvedValue([
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt: new Date('2026-03-15T10:00:00.000Z'),
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Jane', lastName: 'Doe' },
        },
        {
          eventId: 'event-1',
          rsvp: 'Invited',
          sentAt: new Date('2026-04-02T10:00:00.000Z'),
          submittedAt: null,
          event: { name: 'Ceremony' },
          guest: { firstName: 'Late', lastName: 'Addition' },
        },
      ])

      const result = await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      const sent = result.filter((e) => e.type === 'INVITATION_SENT')
      expect(sent.map((e) => e.date.toISOString())).toEqual([
        '2026-04-02T10:00:00.000Z',
        '2026-03-15T10:00:00.000Z',
      ])
    })

    it('checks guest:view permission', async () => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
      mockFindByHouseholdId.mockResolvedValue([])
      mockInvitationFindMany.mockResolvedValue([])
      mockGiftFindMany.mockResolvedValue([])

      await service.getTimelineForHousehold(actorContext, 'wedding-1', 'household-1')

      expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { guest: ['read'] })
    })
  })

  it('should leave out notes another wedding saved on the household', async () => {
    const note = { householdId: 'household-1', actorType: 'couple', createdAt: new Date() }
    const notes = [
      { ...note, id: 'ours', weddingId: 'wedding-1', message: 'Ours' },
      { ...note, id: 'theirs', weddingId: 'wedding-2', message: 'Theirs' },
    ]
    const findMany = jest.fn(async ({ where }: { where: Record<string, string> }) =>
      notes.filter((row) =>
        Object.entries(where).every(([key, value]) => row[key as keyof typeof row] === value)
      )
    )
    mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
    mockInvitationFindMany.mockResolvedValue([])
    mockGiftFindMany.mockResolvedValue([])
    const realRepository = new CommunicationLogRepository({ householdNote: { findMany } } as never)
    const scopedService = new CommunicationLogService(realRepository, mockDb as never)

    const timeline = await scopedService.getTimelineForHousehold(
      actorContext,
      'wedding-1',
      'household-1'
    )

    expect(timeline.map((entry) => entry.message)).toEqual(['Ours'])
  })

  describe('addNote', () => {
    beforeEach(() => {
      mockHouseholdFindFirst.mockResolvedValue({ id: 'household-1' })
    })

    it('should reject a note for a household in another wedding', async () => {
      mockHouseholdFindFirst.mockResolvedValue(null)

      await expect(
        service.addNote(actorContext, 'wedding-1', 'household-other', 'Hello')
      ).rejects.toThrow('Household does not belong to your wedding')

      expect(mockHouseholdFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'household-other', weddingId: 'wedding-1' } })
      )
      expect(mockCreate).not.toHaveBeenCalled()
    })

    it('creates a note with couple actorType', async () => {
      const mockNote = {
        id: 'note-1',
        householdId: 'household-1',
        weddingId: 'wedding-1',
        message: 'Spoke with Sarah about +1',
        actorType: 'couple' as const,
        createdAt: new Date(),
      }
      mockCreate.mockResolvedValue(mockNote)

      const result = await service.addNote(
        actorContext,
        'wedding-1',
        'household-1',
        'Spoke with Sarah about +1'
      )

      expect(result).toEqual(mockNote)
      expect(mockCreate).toHaveBeenCalledWith({
        householdId: 'household-1',
        weddingId: 'wedding-1',
        message: 'Spoke with Sarah about +1',
        actorType: 'couple',
      })
    })

    it('checks guest:update permission', async () => {
      mockCreate.mockResolvedValue({})

      await service.addNote(actorContext, 'wedding-1', 'household-1', 'test')

      expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { guest: ['update'] })
    })
  })

  describe('deleteNote', () => {
    it('deletes a note that belongs to the wedding', async () => {
      const mockNote = {
        id: 'note-1',
        householdId: 'household-1',
        weddingId: 'wedding-1',
        message: 'Old note',
        actorType: 'couple' as const,
        createdAt: new Date(),
      }
      mockBelongsToWedding.mockResolvedValue(true)
      mockDelete.mockResolvedValue(mockNote)

      const result = await service.deleteNote(actorContext, 'wedding-1', 'note-1')

      expect(result).toEqual(mockNote)
      expect(mockBelongsToWedding).toHaveBeenCalledWith('note-1', 'wedding-1')
      expect(mockDelete).toHaveBeenCalledWith('note-1')
    })

    it('rejects deletion when note does not belong to wedding', async () => {
      mockBelongsToWedding.mockResolvedValue(false)

      await expect(service.deleteNote(actorContext, 'wedding-1', 'note-wrong')).rejects.toThrow(
        TRPCError
      )

      expect(mockDelete).not.toHaveBeenCalled()
    })

    it('checks guest:update permission', async () => {
      mockBelongsToWedding.mockResolvedValue(true)
      mockDelete.mockResolvedValue({})

      await service.deleteNote(actorContext, 'wedding-1', 'note-1')

      expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { guest: ['update'] })
    })
  })
})
