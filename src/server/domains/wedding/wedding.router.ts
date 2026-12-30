/**
 * Wedding Domain - Router
 *
 * tRPC router for wedding-related endpoints.
 * This is a thin layer that handles input validation and delegates to the service.
 */

import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { formatCoupleFullNames } from '~/lib/couple-names'
import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc'
import { listMyWorkspaces, switchWorkspace } from '~/server/application/workspace/workspace-scope'
import { requireActiveWeddingId } from '~/server/authz/active-wedding'
import { requirePermission } from '~/server/authz/permission-checker'
import { readWorkspaceCapabilities } from '~/server/authz/workspace-capabilities'
import { eventService } from '~/server/domains/event'
import { weddingService } from '~/server/domains/wedding'
import {
  createWeddingSchema,
  toggleWeddingAddOnSchema,
  updateWeddingSchema,
  weddingDetailsPatchSchema,
} from '~/server/domains/wedding/wedding.validator'

export const weddingRouter = createTRPCRouter({
  /**
   * Create a new wedding (onboarding)
   * Creates wedding, UserWedding join entry, optional event, and updates user profile
   */
  create: protectedProcedure.input(createWeddingSchema).mutation(async ({ ctx, input }) => {
    return weddingService.createWedding(ctx.auth.userId, {
      userId: ctx.auth.userId,
      ...input,
    })
  }),

  /**
   * Update wedding settings
   */
  update: protectedProcedure.input(updateWeddingSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

    return weddingService.updateWedding({
      ctx: ctx.authz,
      weddingId,
      data: input,
    })
  }),

  /**
   * Get wedding details and display preferences for the settings page
   */
  getDetails: protectedProcedure.query(async ({ ctx }) => {
    requirePermission(ctx.authz, { wedding: ['read'] })
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    const wedding = await weddingService.getById(weddingId)
    if (!wedding) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Wedding not found' })
    }

    // TODO(review-quality): replace first-event fallback with explicit ceremony/primary-event lookup.
    const events = await eventService.getWeddingEvents(wedding.id)
    const primaryEvent = events?.[0]
    return {
      groomFirstName: wedding.groomFirstName,
      groomLastName: wedding.groomLastName,
      brideFirstName: wedding.brideFirstName,
      brideLastName: wedding.brideLastName,
      nameOrder: wedding.nameOrder ?? 'BRIDE_FIRST',
      timeFormat: wedding.timeFormat ?? 'TWENTY_FOUR_HOUR',
      weddingDate: primaryEvent?.date?.toISOString() ?? undefined,
      weddingLocation: primaryEvent?.venue ?? undefined,
      primaryEventId: primaryEvent?.id ?? undefined,
    }
  }),

  /**
   * Update wedding details and display preferences from settings
   */
  updateDetails: protectedProcedure
    .input(weddingDetailsPatchSchema)
    .mutation(async ({ ctx, input }) => {
      const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

      await weddingService.updateWedding({
        ctx: ctx.authz,
        weddingId,
        data: input,
      })

      return { success: true }
    }),

  toggleAddOn: protectedProcedure
    .input(toggleWeddingAddOnSchema)
    .mutation(async ({ ctx, input }) => {
      const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

      return weddingService.toggleAddOn({
        ctx: ctx.authz,
        weddingId,
        addOn: input.addOn,
        enabled: input.enabled,
      })
    }),

  /**
   * Get wedding for current user (legacy endpoint; resolves the active workspace).
   */
  getByUserId: protectedProcedure.query(async ({ ctx }) => {
    requirePermission(ctx.authz, { wedding: ['read'] })
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    const wedding = await weddingService.getById(weddingId)
    if (!wedding) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Wedding not found' })
    }
    return wedding
  }),

  /**
   * Get wedding for current active workspace scope
   */
  getActive: protectedProcedure.query(async ({ ctx }) => {
    requirePermission(ctx.authz, { wedding: ['read'] })
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    const wedding = await weddingService.getById(weddingId)
    if (!wedding) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Wedding not found' })
    }
    return wedding
  }),

  /**
   * Check if current user has a wedding (via active workspace scope)
   */
  hasWedding: protectedProcedure.query(({ ctx }) => {
    return ctx.auth.activeWeddingId !== null
  }),

  /**
   * List every wedding the current user can access.
   */
  listMyWorkspaces: protectedProcedure.query(async ({ ctx }) => {
    const workspaces = await listMyWorkspaces(ctx.auth.userId)

    return workspaces.map((workspace) => ({
      organizationId: workspace.organizationId,
      displayName: formatCoupleFullNames(workspace).join(' & ') || 'Wedding',
      isActive: workspace.organizationId === ctx.auth.activeOrganization?.organizationId,
    }))
  }),

  /**
   * Switch the current session and saved preference to another wedding.
   */
  switchWorkspace: protectedProcedure
    .input(z.object({ organizationId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const workspace = await switchWorkspace({
        expectedOrganizationId: ctx.auth.activeOrganization?.organizationId ?? null,
        session: ctx.auth.session,
        userId: ctx.auth.userId,
        organizationId: input.organizationId,
      })

      if (!workspace) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'You do not have access to that wedding.',
        })
      }

      return {
        ...workspace,
        capabilities: readWorkspaceCapabilities(workspace.activeOrganization?.role),
      }
    }),

  /**
   * Canonical workspace payload for client-side role/capability display.
   */
  getWorkspace: protectedProcedure.query(async ({ ctx }) => {
    const weddingId = ctx.auth.activeWeddingId
    const wedding = weddingId ? await weddingService.getById(weddingId) : null
    return {
      organizationId: ctx.auth.activeOrganization?.organizationId ?? null,
      weddingId: weddingId ?? null,
      role: ctx.auth.activeOrganization?.role ?? null,
      capabilities: readWorkspaceCapabilities(ctx.auth.activeOrganization?.role),
      enabledAddOns: wedding?.enabledAddOns ?? [],
    }
  }),
})
