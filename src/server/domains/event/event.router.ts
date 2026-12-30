/**
 * Event Domain - Router
 *
 * tRPC router for event-related endpoints.
 * This is a thin layer that handles input validation and delegates to the service.
 */

import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc'
import { eventInsightsService } from '~/server/application/event-insights'
import { eventManagementService } from '~/server/application/event-management'
import { requireActiveWeddingId } from '~/server/authz/active-wedding'
import { eventService } from '~/server/domains/event'
import {
  chooseWeddingEventSchema,
  createEventSchema,
  deleteEventSchema,
  updateCollectRsvpSchema,
  updateEventSchema,
} from '~/server/domains/event/event.validator'

export const eventRouter = createTRPCRouter({
  chooseWeddingEvent: protectedProcedure
    .input(chooseWeddingEventSchema)
    .mutation(({ ctx, input }) =>
      eventService.chooseWeddingEvent({
        ctx: ctx.authz,
        weddingId: requireActiveWeddingId(ctx.auth.activeWeddingId),
        eventId: input.eventId,
      })
    ),

  /**
   * Create a new event
   * Auto-creates invitations for all existing guests
   */
  create: protectedProcedure.input(createEventSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return eventManagementService.createEvent(ctx.authz, weddingId, input)
  }),

  /**
   * Get all events for the current user's wedding
   */
  getAllByUserId: protectedProcedure.query(async ({ ctx }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return eventInsightsService.listEvents(ctx.authz, weddingId)
  }),

  /**
   * Get all events for the current user's wedding with RSVP statistics
   */
  getAllByUserIdWithStats: protectedProcedure.query(async ({ ctx }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return eventInsightsService.listEventsWithStats(ctx.authz, weddingId)
  }),

  /**
   * Update an existing event
   */
  update: protectedProcedure.input(updateEventSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return eventManagementService.updateEvent(ctx.authz, weddingId, input)
  }),

  /**
   * Update collect RSVP status for an event
   */
  updateCollectRsvp: protectedProcedure
    .input(updateCollectRsvpSchema)
    .mutation(async ({ ctx, input }) => {
      const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
      return eventService.updateCollectRsvp(ctx.authz, weddingId, input.eventId, input.collectRsvp)
    }),

  /**
   * Delete an event
   */
  delete: protectedProcedure.input(deleteEventSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return eventManagementService.deleteEvent(ctx.authz, weddingId, input.eventId)
  }),
})
