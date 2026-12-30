import { TRPCError } from '@trpc/server'

jest.mock('~/server/authz/permission-checker', () => ({
  requirePermission: jest.fn(),
}))

jest.mock('~/server/domains/checklist')
jest.mock('~/server/domains/event/event.repository')
jest.mock('~/server/domains/guest/guest.repository')
jest.mock('~/server/domains/invitation/invitation.repository')

import { EventManagementService } from '~/server/application/event-management/event-management.service'
import { requirePermission } from '~/server/authz/permission-checker'
import { mockEnsureSeeded, resetMocks as resetChecklistMocks } from '~/server/domains/checklist'
import {
  EventRepository,
  mockBelongsToWedding,
  mockCreate,
  mockDelete,
  mockEvent,
  mockFindById,
  mockUpdate,
  resetMocks as resetEventRepoMocks,
} from '~/server/domains/event/event.repository'
import {
  GuestRepository,
  mockFindIdsByWeddingId,
  mockFindUninvitedTagAlongIds,
  resetMocks as resetGuestMocks,
} from '~/server/domains/guest/guest.repository'
import {
  InvitationRepository,
  mockCreateMany,
  resetMocks as resetInvitationMocks,
} from '~/server/domains/invitation/invitation.repository'

const mockRequirePermission = requirePermission as jest.Mock
const mockEnsureSeededFn = mockEnsureSeeded as jest.Mock
const mockBelongsToWeddingFn = mockBelongsToWedding as jest.Mock
const mockFindByIdFn = mockFindById as jest.Mock
const mockCreateFn = mockCreate as jest.Mock
const mockUpdateFn = mockUpdate as jest.Mock
const mockDeleteFn = mockDelete as jest.Mock

const actorContext = {
  userId: 'user-123',
  activeOrganization: {
    organizationId: 'org-123',
    role: 'owner',
  },
}

const tx = { __tx: true }
const mockRunInTransaction = jest.fn()

describe('EventManagementService', () => {
  let service: EventManagementService

  beforeEach(() => {
    resetEventRepoMocks()
    resetChecklistMocks()
    resetGuestMocks()
    resetInvitationMocks()
    mockRequirePermission.mockReset()
    mockRequirePermission.mockReturnValue({ organizationId: 'org-123', role: 'owner' })
    mockEnsureSeededFn.mockResolvedValue({
      eventId: 'event-123',
      seededMilestoneCount: 13,
      seededTaskCount: 58,
      enabledAddOnsUpdated: false,
    })

    mockBelongsToWeddingFn.mockResolvedValue(true)
    mockCreateFn.mockResolvedValue(mockEvent)
    mockUpdateFn.mockResolvedValue(mockEvent)
    mockDeleteFn.mockResolvedValue(mockEvent)

    mockFindByIdFn.mockResolvedValue(mockEvent)
    mockFindIdsByWeddingId.mockResolvedValue([])
    mockFindUninvitedTagAlongIds.mockResolvedValue([])
    mockRunInTransaction.mockImplementation((work: (handle: unknown) => unknown) => work(tx))
    const repo = new EventRepository({})
    service = new EventManagementService(repo, mockRunInTransaction)
  })

  it('requires event create permission before creating', async () => {
    await service.createEvent(actorContext, 'wedding-123', { eventName: 'Ceremony' })

    expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { event: ['create'] })
    expect(mockEnsureSeededFn).toHaveBeenCalledWith('wedding-123', tx)
  })

  it('requires event update permission before updating', async () => {
    await service.updateEvent(actorContext, 'wedding-123', {
      eventId: 'event-123',
      eventName: 'Updated',
    })

    expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { event: ['update'] })
  })

  it('requires event delete permission before deleting', async () => {
    mockDeleteFn.mockResolvedValue(mockEvent)

    await service.deleteEvent(actorContext, 'wedding-123', 'event-123')

    expect(mockRequirePermission).toHaveBeenCalledWith(actorContext, { event: ['delete'] })
    expect(mockDeleteFn).toHaveBeenCalledWith('event-123')
  })

  it('rejects update when event is outside wedding scope', async () => {
    mockBelongsToWeddingFn.mockResolvedValue(false)

    await expect(
      service.updateEvent(actorContext, 'wedding-123', {
        eventId: 'event-999',
        eventName: 'Blocked',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(mockRunInTransaction).not.toHaveBeenCalled()
  })

  it('rejects delete when event is outside wedding scope', async () => {
    mockBelongsToWeddingFn.mockResolvedValue(false)

    await expect(
      service.deleteEvent(actorContext, 'wedding-123', 'event-999')
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })

    expect(mockDeleteFn).not.toHaveBeenCalled()
  })

  it('rejects create when permission is missing', async () => {
    mockRequirePermission.mockImplementation(() => {
      throw new TRPCError({ code: 'FORBIDDEN' })
    })

    await expect(
      service.createEvent(actorContext, 'wedding-123', {
        eventName: 'Blocked',
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(mockRunInTransaction).not.toHaveBeenCalled()
  })

  it('bubbles seeding failures from inside the event transaction', async () => {
    mockEnsureSeededFn.mockRejectedValue(new Error('seed failed'))

    await expect(
      service.createEvent(actorContext, 'wedding-123', {
        eventName: 'Ceremony',
      })
    ).rejects.toThrow('seed failed')
  })

  describe('invitations created with the event', () => {
    const notInvited = (guestId: number) => ({
      weddingId: 'wedding-123',
      guestId,
      eventId: 'event-123',
      rsvp: 'Not Invited',
    })

    it.each([
      [undefined, true],
      [false, true],
      [true, false],
    ])('allowTagAlongs=%s leaves out tag-alongs: %s', async (allowTagAlongs, excludeTagAlongs) => {
      mockFindIdsByWeddingId.mockResolvedValue([1, 2])

      await service.createEvent(actorContext, 'wedding-123', {
        eventName: 'Ceremony',
        allowTagAlongs,
      })

      expect(mockFindIdsByWeddingId).toHaveBeenCalledWith('wedding-123', { excludeTagAlongs })
      expect(mockCreateMany).toHaveBeenCalledWith([notInvited(1), notInvited(2)])
    })

    it('writes through repositories scoped to the transaction', async () => {
      mockFindIdsByWeddingId.mockResolvedValue([1])

      await service.createEvent(actorContext, 'wedding-123', { eventName: 'Ceremony' })

      expect(EventRepository).toHaveBeenLastCalledWith(tx)
      expect(GuestRepository).toHaveBeenLastCalledWith(tx)
      expect(InvitationRepository).toHaveBeenLastCalledWith(tx)
    })

    it('skips the insert when the wedding has no guests', async () => {
      await service.createEvent(actorContext, 'wedding-123', { eventName: 'Ceremony' })

      expect(mockCreateMany).not.toHaveBeenCalled()
    })

    it('adds missing tag-alongs when an update starts allowing them', async () => {
      mockFindUninvitedTagAlongIds.mockResolvedValue([3])

      await service.updateEvent(actorContext, 'wedding-123', {
        eventId: 'event-123',
        eventName: 'Ceremony',
        collectRsvp: true,
        allowTagAlongs: true,
      })

      for (const repository of [EventRepository, GuestRepository, InvitationRepository]) {
        expect(repository).toHaveBeenLastCalledWith(tx)
      }
      expect(mockFindUninvitedTagAlongIds).toHaveBeenCalledWith('wedding-123', 'event-123')
      expect(mockCreateMany).toHaveBeenCalledWith([notInvited(3)])
      expect(mockUpdateFn).toHaveBeenCalledWith(
        'event-123',
        expect.objectContaining({ name: 'Ceremony', collectRsvp: true, allowTagAlongs: true })
      )
    })

    it.each([
      [true, true],
      [true, false],
      [false, false],
    ])('adds nothing when tag-alongs go from %s to %s', async (before, after) => {
      mockFindByIdFn.mockResolvedValue({ ...mockEvent, allowTagAlongs: before })
      mockFindUninvitedTagAlongIds.mockResolvedValue([3])

      await service.updateEvent(actorContext, 'wedding-123', {
        eventId: 'event-123',
        eventName: 'Ceremony',
        allowTagAlongs: after,
      })

      expect(mockCreateMany).not.toHaveBeenCalled()
    })
  })
})
