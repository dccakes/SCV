import type { GuestAgeGroup } from '@prisma/client'

import type { RsvpStatus } from '~/lib/constants/rsvp'

export type AddressFields = {
  address1?: string | null
  address2?: string | null
  city?: string | null
  state?: string | null
  zipCode?: string | null
  country?: string | null
}

export type GuestSearchFilters = {
  query?: string
  eventId?: string
  rsvp?: RsvpStatus
  invitationSent?: boolean
  tag?: string
  ageGroup?: GuestAgeGroup
  missing?: 'address' | 'email' | 'phone'
  limit: number
  offset: number
}

export type GuestEventRsvp = {
  eventId: string
  eventName: string
  status: string
  invitationSentOn: string | null
}

export type GuestSummary = {
  guestId: number
  householdId: string
  name: string
  email: string | null
  phone: string | null
  ageGroup: GuestAgeGroup | null
  isPrimaryContact: boolean
  isTagAlong: boolean
  tags: string[]
  rsvps: GuestEventRsvp[]
}

export type GuestSearchResult = {
  total: number
  guests: GuestSummary[]
  availableTags: string[]
}

export type HouseholdDetails = {
  householdId: string
  address: Required<AddressFields>
  notes: string | null
  guests: GuestSummary[]
}

export type NewGuestInput = {
  firstName: string
  lastName?: string
  email?: string | null
  phone?: string | null
  ageGroup?: GuestAgeGroup
  isTagAlong?: boolean
  tags?: string[]
}

export type AddHouseholdInput = AddressFields & {
  guests: NewGuestInput[]
  notes?: string | null
  inviteToEventIds: string[]
  allowDuplicate?: boolean
}

export type AddGuestInput = {
  householdId: string
  guest: NewGuestInput
  inviteToEventIds: string[]
  allowDuplicate?: boolean
}

export type UpdateGuestInput = {
  guestId: number
  firstName?: string
  lastName?: string
  email?: string | null
  phone?: string | null
  ageGroup?: GuestAgeGroup
  addTags?: string[]
  removeTags?: string[]
  createMissingTags?: boolean
}

export type UpdateHouseholdInput = AddressFields & { householdId: string; notes?: string | null }

export type RsvpUpdate = { eventId: string; status: RsvpStatus; guestIds: number[] }

export type RsvpChange = {
  guestId: number
  eventId: string
  from: string | null
  to: RsvpStatus
}

export type SetRsvpsResult = {
  changed: RsvpChange[]
  unchangedCount: number
  /** Guests who already replied and were left alone. */
  keptReplies: Array<{ guestId: number; name: string; eventId: string; currentStatus: string }>
}

export type MarkSentInput = {
  eventId: string
  householdIds?: string[]
  allInvited?: boolean
  sentOn?: string
}

export type MarkSentResult = {
  recordedGuestCount: number
  householdsRecorded: number
  /** Requested households with nothing to record. */
  skippedHouseholds: Array<{ householdId: string; reason: 'already recorded' | 'nobody invited' }>
}
