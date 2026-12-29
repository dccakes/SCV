/**
 * Invitation Domain - Service
 *
 * Business logic for the Invitation domain.
 * Handles invitation creation, RSVP updates, and retrieval.
 */

import { TRPCError } from '@trpc/server'

import type { AuthzContext } from '~/server/authz/authorization.types'
import { requirePermission } from '~/server/authz/permission-checker'
import type { InvitationRepository } from '~/server/domains/invitation/invitation.repository'
import type {
  BulkUpdateInvitationsInput,
  CreateInvitationInput,
  Invitation,
  RsvpStats,
  SetHouseholdInvitationSentInput,
  UpdateInvitationInput,
} from '~/server/domains/invitation/invitation.types'

export class InvitationService {
  constructor(private invitationRepository: InvitationRepository) {}

  /**
   * Create a new invitation
   */
  async createInvitation(
    ctx: AuthzContext,
    weddingId: string,
    data: CreateInvitationInput
  ): Promise<Invitation> {
    this.requireInvitationPermission(ctx, 'create')

    const [guestInWedding, eventInWedding] = await Promise.all([
      this.invitationRepository.guestBelongsToWedding(data.guestId, weddingId),
      this.invitationRepository.eventBelongsToWedding(data.eventId, weddingId),
    ])

    if (!guestInWedding || !eventInWedding) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Invitation target is outside the requested wedding scope',
      })
    }

    return this.invitationRepository.create({
      guestId: data.guestId,
      eventId: data.eventId,
      rsvp: data.rsvp,
      weddingId,
    })
  }

  /**
   * Update an invitation RSVP
   */
  async updateInvitation(
    ctx: AuthzContext,
    weddingId: string,
    data: UpdateInvitationInput
  ): Promise<Invitation> {
    this.requireRsvpPermission(ctx, 'edit_response')

    const belongs = await this.invitationRepository.belongsToWedding(
      data.guestId,
      data.eventId,
      weddingId
    )
    if (!belongs) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    return this.invitationRepository.update(data.guestId, data.eventId, {
      rsvp: data.rsvp,
    })
  }

  /**
   * Get all invitations for a wedding
   */
  async getAllByWeddingId(weddingId: string | null): Promise<Invitation[] | undefined> {
    if (!weddingId) {
      return undefined
    }
    return this.invitationRepository.findByWeddingId(weddingId)
  }

  /**
   * Get all invitations for an event, scoped to a wedding (throws FORBIDDEN if out of scope)
   */
  async getByEventIdInWedding(eventId: string, weddingId: string): Promise<Invitation[]> {
    const inScope = await this.invitationRepository.eventBelongsToWedding(eventId, weddingId)
    if (!inScope) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }
    return this.invitationRepository.findByEventId(eventId)
  }

  /**
   * Get all invitations for an event
   */
  async getByEventId(eventId: string): Promise<Invitation[]> {
    return this.invitationRepository.findByEventId(eventId)
  }

  /**
   * Get all invitations for a guest
   */
  async getByGuestId(guestId: number): Promise<Invitation[]> {
    return this.invitationRepository.findByGuestId(guestId)
  }

  /**
   * Get RSVP statistics for an event
   */
  async getStatsForEvent(eventId: string): Promise<RsvpStats> {
    return this.invitationRepository.getRsvpCountsByEventId(eventId)
  }

  /**
   * Bulk update invitations (e.g., mark multiple guests as "Invited" for an event)
   */
  async bulkUpdateInvitations(
    ctx: AuthzContext,
    weddingId: string,
    data: BulkUpdateInvitationsInput
  ): Promise<Invitation[]> {
    this.requireRsvpPermission(ctx, 'edit_response')

    const allBelong = await this.invitationRepository.allBelongToWedding(
      data.invitations.map((inv) => ({ guestId: inv.guestId, eventId: inv.eventId })),
      weddingId
    )

    if (!allBelong) {
      throw new TRPCError({ code: 'FORBIDDEN' })
    }

    return this.invitationRepository.updateMany(
      data.invitations.map((inv) => ({
        guestId: inv.guestId,
        eventId: inv.eventId,
        rsvp: inv.rsvp,
      }))
    )
  }

  /**
   * Record (or undo) that a household's invitation to an event was sent.
   * The app does not send invitations itself, so this is the only source of
   * sentAt: the couple marks it once they have actually sent it. Because it is
   * record-keeping rather than sending, it uses the same permission as editing
   * an RSVP, so members (not just owners and admins) can record it.
   */
  async setHouseholdInvitationSent(
    ctx: AuthzContext,
    weddingId: string,
    data: SetHouseholdInvitationSentInput
  ): Promise<{ count: number }> {
    this.requireRsvpPermission(ctx, 'edit_response')

    const inScope = await this.invitationRepository.householdAndEventBelongToWedding(
      data.householdId,
      data.eventId,
      weddingId
    )
    if (!inScope) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Household or event is outside the requested wedding scope',
      })
    }

    if (data.sent) {
      return this.invitationRepository.markSentForHouseholdEvent(
        weddingId,
        data.householdId,
        data.eventId,
        new Date()
      )
    }

    return this.invitationRepository.clearSentForHouseholdEvent(
      weddingId,
      data.householdId,
      data.eventId
    )
  }

  /**
   * Create invitations for a guest across multiple events
   */
  async createForGuestAndEvents(
    guestId: number,
    eventIds: string[],
    weddingId: string,
    defaultRsvp = 'Not Invited'
  ): Promise<{ count: number }> {
    return this.invitationRepository.createMany(
      eventIds.map((eventId) => ({
        guestId,
        eventId,
        rsvp: defaultRsvp,
        weddingId,
      }))
    )
  }

  /**
   * Create invitations for multiple guests across multiple events
   */
  async createForGuestsAndEvents(
    guests: Array<{ id: number }>,
    events: Array<{ id: string }>,
    weddingId: string,
    defaultRsvp = 'Not Invited'
  ): Promise<{ count: number }> {
    const invitations = guests.flatMap((guest) =>
      events.map((event) => ({
        guestId: guest.id,
        eventId: event.id,
        rsvp: defaultRsvp,
        weddingId,
      }))
    )
    return this.invitationRepository.createMany(invitations)
  }

  private requireInvitationPermission(ctx: AuthzContext, action: 'create'): void {
    requirePermission(ctx, {
      guest_invitation: [action],
    })
  }

  private requireRsvpPermission(ctx: AuthzContext, action: 'edit_response'): void {
    requirePermission(ctx, {
      rsvp: [action],
    })
  }
}
