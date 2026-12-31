/**
 * Question Domain - Router
 *
 * tRPC router for question-related endpoints.
 * This is a thin layer that handles input validation and delegates to the service.
 */

import { z } from 'zod'

import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc'
import { requireActiveWeddingId } from '~/server/authz/active-wedding'
import { requirePermission } from '~/server/authz/permission-checker'

import { questionService } from '~/server/domains/question'
import {
  deleteQuestionSchema,
  upsertQuestionSchema,
} from '~/server/domains/question/question.validator'

export const questionRouter = createTRPCRouter({
  /**
   * Upsert a question (create or update)
   */
  upsert: protectedProcedure.input(upsertQuestionSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

    return questionService.upsertQuestion({
      ctx: ctx.authz,
      weddingId,
      organizationId: ctx.auth.activeOrganization?.organizationId ?? null,
      data: input,
    })
  }),

  /**
   * Delete a question
   */
  delete: protectedProcedure.input(deleteQuestionSchema).mutation(async ({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

    return questionService.deleteQuestion({
      ctx: ctx.authz,
      weddingId,
      organizationId: ctx.auth.activeOrganization?.organizationId ?? null,
      data: input,
    })
  }),

  /**
   * Get the website-level general questions (asked of every household that RSVPs),
   * plus the website id and RSVP-enabled gate, for the authoring UI.
   */
  getWebsiteQuestions: protectedProcedure.query(async ({ ctx }) => {
    requirePermission(ctx.authz, { website: ['read'] })
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

    return questionService.getWebsiteQuestions(weddingId)
  }),

  /**
   * Get every RSVP answer a household submitted, grouped by question, for display.
   */
  getAnswersByHousehold: protectedProcedure
    .input(z.object({ householdId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      requirePermission(ctx.authz, { rsvp: ['read_responses'] })
      const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)

      return questionService.getAnswersByHousehold({
        weddingId,
        householdId: input.householdId,
      })
    }),
})
