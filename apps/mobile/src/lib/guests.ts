import { RSVP_STATUS, type RsvpStatus } from '~/lib/constants/rsvp'

type SourceGuest = {
  id: number
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  invitations: Array<{ eventId: string; rsvp: string | null }>
}

type SourceHousehold = { id: string; notes: string | null; guests: SourceGuest[] }

type SourceEvent = { id: string; name: string }

export type GuestRow = {
  id: number
  name: string
  email: string | null
  phone: string | null
  notes: string | null
  status: string
  household: string[]
  replies: Array<{ event: string; rsvp: string }>
}

export const GUEST_FILTERS = [
  'All',
  RSVP_STATUS.ATTENDING,
  RSVP_STATUS.INVITED,
  RSVP_STATUS.DECLINED,
] as const

export type GuestFilter = (typeof GUEST_FILTERS)[number]

const fullName = (guest: SourceGuest): string =>
  [guest.firstName, guest.lastName].filter(Boolean).join(' ')

/** Same rules as the web guest list when it shows all events at once. */
const overallStatus = (replies: GuestRow['replies']): RsvpStatus | 'Mixed' => {
  const has = (status: RsvpStatus) => replies.some(({ rsvp }) => rsvp === status)
  if (has(RSVP_STATUS.ATTENDING) && has(RSVP_STATUS.DECLINED)) return 'Mixed'
  if (has(RSVP_STATUS.ATTENDING)) return RSVP_STATUS.ATTENDING
  if (has(RSVP_STATUS.DECLINED)) return RSVP_STATUS.DECLINED
  if (has(RSVP_STATUS.INVITED)) return RSVP_STATUS.INVITED
  return RSVP_STATUS.NOT_INVITED
}

export const toGuestRows = (
  households: readonly SourceHousehold[],
  events: readonly SourceEvent[]
): GuestRow[] =>
  households
    .flatMap((household) =>
      household.guests.map((guest) => {
        const replies = events.flatMap((event) => {
          const invitation = guest.invitations.find(({ eventId }) => eventId === event.id)
          return invitation
            ? [{ event: event.name, rsvp: invitation.rsvp ?? RSVP_STATUS.NOT_INVITED }]
            : []
        })
        return {
          id: guest.id,
          name: fullName(guest),
          email: guest.email,
          phone: guest.phone,
          notes: household.notes,
          status: overallStatus(replies),
          household: household.guests.filter(({ id }) => id !== guest.id).map(fullName),
          replies,
        }
      })
    )
    .sort((a, b) => a.name.localeCompare(b.name))

const searchable = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

export const filterGuests = (
  rows: readonly GuestRow[],
  query: string,
  filter: GuestFilter
): GuestRow[] => {
  const needle = searchable(query)
  return rows.filter(
    (row) =>
      (filter === 'All' || row.replies.some(({ rsvp }) => rsvp === filter)) &&
      searchable(row.name).includes(needle)
  )
}

export const countGuests = (rows: readonly GuestRow[]): Record<GuestFilter, number> => ({
  All: rows.length,
  Attending: filterGuests(rows, '', 'Attending').length,
  Invited: filterGuests(rows, '', 'Invited').length,
  Declined: filterGuests(rows, '', 'Declined').length,
})
