import { countGuests, filterGuests, toGuestRows } from '@/lib/guests'

const events = [
  { id: 'ceremony', name: 'Ceremony' },
  { id: 'brunch', name: 'Brunch' },
]

const guest = (
  id: number,
  firstName: string,
  lastName: string,
  invitations: Array<{ eventId: string; rsvp: string | null }>
) => ({ id, firstName, lastName, email: null, phone: null, invitations })

const households = [
  {
    id: 'h1',
    notes: 'Allergic to nuts',
    guests: [
      guest(1, 'Zoë', 'Adams', [{ eventId: 'ceremony', rsvp: 'Attending' }]),
      guest(2, 'Ben', 'Adams', [
        { eventId: 'ceremony', rsvp: 'Attending' },
        { eventId: 'brunch', rsvp: 'Declined' },
      ]),
    ],
  },
  {
    id: 'h2',
    notes: null,
    guests: [
      guest(3, 'Cara', 'Young', [{ eventId: 'ceremony', rsvp: 'Invited' }]),
      guest(4, 'Dan', 'Moss', []),
    ],
  },
]

const rows = toGuestRows(households, events)

describe('guest list', () => {
  it('should list every guest alphabetically with their overall reply', () => {
    expect(rows.map(({ name, status }) => [name, status])).toEqual([
      ['Ben Adams', 'Mixed'],
      ['Cara Young', 'Invited'],
      ['Dan Moss', 'Not Invited'],
      ['Zoë Adams', 'Attending'],
    ])
  })

  it('should show who else is in the household and the reply for each event', () => {
    expect(rows[0]).toMatchObject({
      household: ['Zoë Adams'],
      notes: 'Allergic to nuts',
      replies: [
        { event: 'Ceremony', rsvp: 'Attending' },
        { event: 'Brunch', rsvp: 'Declined' },
      ],
    })
  })

  it('should find a guest without typing accents', () => {
    expect(filterGuests(rows, 'zoe ad', 'All').map(({ name }) => name)).toEqual(['Zoë Adams'])
  })

  it('should include guests with mixed replies when looking at who is attending or declined', () => {
    expect(filterGuests(rows, '', 'Attending').map(({ id }) => id)).toEqual([2, 1])
    expect(filterGuests(rows, '', 'Declined').map(({ id }) => id)).toEqual([2])
  })

  it('should show who still has to reply to at least one event', () => {
    expect(filterGuests(rows, '', 'Invited').map(({ id }) => id)).toEqual([3])
  })

  it('should count guests the same way the filters list them', () => {
    expect(countGuests(rows)).toEqual({ All: 4, Attending: 2, Invited: 1, Declined: 1 })
  })
})
