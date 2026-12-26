/**
 * Event Management Application Service
 *
 * Orchestrates cross-domain operations for event management:
 * - Event creation with auto-invitation generation
 * - Event updates with tag-along invitation management
 *
 * Extracted from EventService to properly separate domain logic
 * from application-level orchestration.
 */

import { TRPCError } from '@trpc/server'

import { RSVP_STATUS } from '~/lib/constants'
import type { AuthzContext } from '~/server/authz/authorization.types'
import { requirePermission } from '~/server/authz/permission-checker'
import { checklistSeedingService } from '~/server/domains/checklist'
import { EventRepository } from '~/server/domains/event/event.repository'
import type { Event } from '~/server/domains/event/event.types'
import type { CreateEventInput, UpdateEventInput } from '~/server/domains/event/event.validator'
import { GuestRepository } from '~/server/domains/guest/guest.repository'
import { InvitationRepository } from '~/server/domains/invitation/invitation.repository'
import type { RunInTransaction, TransactionHandle } from '~/server/infrastructure/transaction'

export class EventManagementService {
  constructor(
    private eventRepo: EventRepository,
    private runInTransaction: RunInTransaction
  ) {}

  /**
   * Create a new event with auto-generated invitations
   *
   * Business rules:
   * - Auto-creates invitations for all existing guests with "Not Invited" status
   * - Tag-alongs only get invitations if the event allows them
   */
  async createEvent(ctx: AuthzContext, weddingId: string, data: CreateEventInput): Promise<Event> {
    this.requireEventPermission(ctx, 'create')

    const {
      eventName: name,
      date,
      startTime,
      endTime,
      venue,
      attire,
      description,
      collectRsvp,
      allowTagAlongs,
    } = data

    return this.runInTransaction(async (tx) => {
      const newEvent = await new EventRepository(tx).create({
        name,
        weddingId,
        date: date ? new Date(date) : undefined,
        startTime,
        endTime,
        venue,
        attire,
        description,
        collectRsvp,
        allowTagAlongs,
      })

      const guestIds = await new GuestRepository(tx).findIdsByWeddingId(weddingId, {
        excludeTagAlongs: !allowTagAlongs,
      })
      await this.addNotInvitedRows(tx, weddingId, newEvent.id, guestIds)

      await checklistSeedingService.ensureSeeded(weddingId, tx)

      return newEvent
    })
  }

  /**
   * Update an existing event with tag-along invitation management
   *
   * When allowTagAlongs changes:
   * - false -> true: Create invitations for tag-alongs that don't already have one
   * - true -> false: Preserve existing invitations (flag controls visibility)
   */
  async updateEvent(ctx: AuthzContext, weddingId: string, data: UpdateEventInput): Promise<Event> {
    this.requireEventPermission(ctx, 'update')

    const belongsToWedding = await this.eventRepo.belongsToWedding(data.eventId, weddingId)
    if (!belongsToWedding) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to update this event',
      })
    }

    return this.runInTransaction(async (tx) => {
      const txEventRepo = new EventRepository(tx)
      const currentEvent = await txEventRepo.findById(data.eventId)
      const wasAllowed = currentEvent?.allowTagAlongs ?? false
      const nowAllowed = data.allowTagAlongs ?? false

      if (!wasAllowed && nowAllowed) {
        const tagAlongIds = await new GuestRepository(tx).findUninvitedTagAlongIds(
          weddingId,
          data.eventId
        )
        await this.addNotInvitedRows(tx, weddingId, data.eventId, tagAlongIds)
      }

      return txEventRepo.update(data.eventId, {
        name: data.eventName,
        date: data.date ? new Date(data.date) : undefined,
        startTime: data.startTime,
        endTime: data.endTime,
        venue: data.venue,
        attire: data.attire,
        description: data.description,
        collectRsvp: data.collectRsvp,
        allowTagAlongs: data.allowTagAlongs,
      })
    })
  }

  /**
   * Delete an event.
   *
   * Note: Cascades to invitations, gifts, and questions via database relations.
   */
  async deleteEvent(ctx: AuthzContext, weddingId: string, eventId: string): Promise<string> {
    this.requireEventPermission(ctx, 'delete')

    const belongsToWedding = await this.eventRepo.belongsToWedding(eventId, weddingId)
    if (!belongsToWedding) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to delete this event',
      })
    }

    const deleted = await this.eventRepo.delete(eventId)
    return deleted.id
  }

  private async addNotInvitedRows(
    tx: TransactionHandle,
    weddingId: string,
    eventId: string,
    guestIds: number[]
  ): Promise<void> {
    if (guestIds.length === 0) return

    await new InvitationRepository(tx).createMany(
      guestIds.map((guestId) => ({ weddingId, guestId, eventId, rsvp: RSVP_STATUS.NOT_INVITED }))
    )
  }

  private requireEventPermission(ctx: AuthzContext, action: 'create' | 'update' | 'delete'): void {
    requirePermission(ctx, {
      event: [action],
    })
  }
}
