import {
  formatEventDate,
  sortEventsByDate,
  summarizeEventSeating,
  summarizeEventTasks,
} from '~/app/(authenicated)/events/_components/event-overview'

const seatingGuest = (id: number, tableId: string | null) => ({ id, tableId })

describe('event overview helpers', () => {
  it('formats the stored calendar day without shifting it to the local timezone', () => {
    const date = new Date('2027-05-17T00:00:00.000Z')

    expect(formatEventDate(date, 'long')).toBe('May 17, 2027')
    expect(formatEventDate(date, 'short')).toBe('Mon, May 17')
  })

  it('says when an event has no date yet', () => {
    expect(formatEventDate(null, 'short')).toBe('Date not set')
  })

  it('sorts events by date with undated events last', () => {
    const events = [
      { id: 'undated', date: null },
      { id: 'brunch', date: new Date('2027-05-18') },
      { id: 'dinner', date: new Date('2027-05-16') },
    ]

    expect(sortEventsByDate(events).map((event) => event.id)).toEqual([
      'dinner',
      'brunch',
      'undated',
    ])
    expect(events[0]?.id).toBe('undated')
  })

  it('counts finished tasks and lists the next open ones', () => {
    const tasks = [
      { id: '1', title: 'Book the band', completed: false },
      { id: '2', title: 'Order flowers', completed: false },
      { id: '3', title: 'Pick readings', completed: false },
      { id: '4', title: 'Rent chairs', completed: false },
      { id: '5', title: 'Find a venue', completed: true },
    ]

    expect(summarizeEventTasks(tasks)).toEqual({
      total: 5,
      completed: 1,
      next: [
        { id: '1', title: 'Book the band' },
        { id: '2', title: 'Order flowers' },
        { id: '3', title: 'Pick readings' },
      ],
    })
  })

  it('counts tables, seated guests and guests who still need a seat', () => {
    expect(
      summarizeEventSeating({
        tables: [{ id: 't1' }, { id: 't2' }],
        households: [
          { guests: [seatingGuest(1, 't1'), seatingGuest(2, null)] },
          { guests: [seatingGuest(3, 't2')] },
        ],
      })
    ).toEqual({ tables: 2, seated: 2, guests: 3 })
  })
})
