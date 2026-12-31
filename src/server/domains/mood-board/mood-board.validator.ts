/**
 * Mood Board Domain - Validators
 */

import { z } from 'zod'
import { BLOB_URL_PATTERN, MAX_MOOD_BOARD_BATCH } from '~/lib/upload-config'
import { MOOD_BOARD_REACTIONS } from '~/server/domains/mood-board/mood-board.types'

export const MAX_MOOD_BOARD_NOTE_LENGTH = 1000

const webUrlSchema = z
  .url({ protocol: /^https?$/, error: 'Paste a full link, starting with https://' })
  .max(2000, 'This link is too long')

const itemIdSchema = z.string().min(1, 'Item ID is required')

export const addMoodBoardImagesSchema = z.object({
  images: z
    .array(
      z.object({
        url: z.string().regex(BLOB_URL_PATTERN, 'Invalid file URL'),
        name: z.string().trim().min(1).max(255),
      })
    )
    .min(1, 'At least one image is required')
    .max(MAX_MOOD_BOARD_BATCH),
})

export const addMoodBoardLinkSchema = z.object({
  url: z.string().trim().pipe(webUrlSchema),
})

export const addLinkedImagesSchema = z.object({
  sourceUrl: webUrlSchema,
  imageUrls: z.array(webUrlSchema).min(1, 'Choose at least one image').max(MAX_MOOD_BOARD_BATCH),
})

export const moodBoardFeedbackFormSchema = z.object({
  reaction: z.enum(MOOD_BOARD_REACTIONS).nullable(),
  note: z
    .string()
    .trim()
    .max(
      MAX_MOOD_BOARD_NOTE_LENGTH,
      `Keep notes to ${MAX_MOOD_BOARD_NOTE_LENGTH} characters or less`
    ),
})

export const setMoodBoardFeedbackSchema = moodBoardFeedbackFormSchema.extend({
  itemId: itemIdSchema,
})

export const deleteMoodBoardItemSchema = z.object({ itemId: itemIdSchema })

export type AddMoodBoardImagesInput = z.infer<typeof addMoodBoardImagesSchema>
export type AddLinkedImagesInput = z.infer<typeof addLinkedImagesSchema>
export type MoodBoardFeedbackFormData = z.infer<typeof moodBoardFeedbackFormSchema>
export type SetMoodBoardFeedbackInput = z.infer<typeof setMoodBoardFeedbackSchema>
