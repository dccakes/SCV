/**
 * Mood Board Domain - Router
 */

import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc'
import { requireActiveWeddingId } from '~/server/authz/active-wedding'
import { moodBoardService } from '~/server/domains/mood-board'
import {
  addLinkedImagesSchema,
  addMoodBoardImagesSchema,
  addMoodBoardLinkSchema,
  deleteMoodBoardItemSchema,
  setMoodBoardFeedbackSchema,
} from '~/server/domains/mood-board/mood-board.validator'

export const moodBoardRouter = createTRPCRouter({
  get: protectedProcedure.query(({ ctx }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.getBoard(ctx.authz, weddingId)
  }),

  addImages: protectedProcedure.input(addMoodBoardImagesSchema).mutation(({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.addImages(ctx.authz, weddingId, input)
  }),

  addLink: protectedProcedure.input(addMoodBoardLinkSchema).mutation(({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.addLink(ctx.authz, weddingId, input.url)
  }),

  addLinkedImages: protectedProcedure.input(addLinkedImagesSchema).mutation(({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.addLinkedImages(ctx.authz, weddingId, input)
  }),

  setFeedback: protectedProcedure.input(setMoodBoardFeedbackSchema).mutation(({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.setFeedback(ctx.authz, weddingId, input)
  }),

  deleteItem: protectedProcedure.input(deleteMoodBoardItemSchema).mutation(({ ctx, input }) => {
    const weddingId = requireActiveWeddingId(ctx.auth.activeWeddingId)
    return moodBoardService.deleteItem(ctx.authz, weddingId, input.itemId)
  }),
})
