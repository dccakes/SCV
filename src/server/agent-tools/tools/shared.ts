import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { RSVP_STATUS } from '~/lib/constants/rsvp'
import { optionalPhoneSchema } from '~/lib/phone/phone-validator'

export const isoDate = z.iso.date()
export const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24 hour HH:MM')
export const id = z.string().min(1)
export const guestId = z.number().int().positive()

export const rsvpStatus = z.enum([
  RSVP_STATUS.NOT_INVITED,
  RSVP_STATUS.INVITED,
  RSVP_STATUS.ATTENDING,
  RSVP_STATUS.DECLINED,
])

export const email = z.string().trim().toLowerCase().pipe(z.email())
export const phone = optionalPhoneSchema.describe(
  'International format with country code, such as +14155550123'
)

export const allowDuplicate = z
  .boolean()
  .optional()
  .describe('Leave out unless a duplicate was reported and the user confirmed this is a new one')

export const today = (): string => new Date().toISOString().slice(0, 10)

export const toDateString = (date: Date | null | undefined): string | null =>
  date?.toISOString().slice(0, 10) ?? null

/**
 * The server runs on UTC, so an evening in the Americas is already tomorrow here.
 * One day of slack keeps a user's own "today" valid.
 */
export const assertNotPast = (date: string | null | undefined): void => {
  if (!date) return
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  if (date < yesterday) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'The date cannot be in the past' })
  }
}

export const assertHasChanges = (fields: Record<string, unknown>): void => {
  if (Object.values(fields).every((value) => value === undefined)) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Give at least one field to change' })
  }
}

export const duplicateError = (message: string): TRPCError =>
  new TRPCError({ code: 'CONFLICT', message: `${message}. Set allowDuplicate to add another` })

export const sameText = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

export const includesText = (values: Array<string | null>, query?: string): boolean => {
  if (!query) return true
  const text = values.filter(Boolean).join(' ').toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((term) => text.includes(term))
}
