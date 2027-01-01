import { fireEvent, render, screen } from '@testing-library/react'

import { EventCard } from '~/app/(authenicated)/events/_components/event-card'
import type { EventWithStats } from '~/server/domains/event/event.types'

const mockEvent: EventWithStats = {
  id: 'evt-1',
  name: 'Ceremony',
  date: new Date('2027-05-17T00:00:00.000Z'),
  startTime: null,
  endTime: null,
  venue: 'Main Hall',
  attire: null,
  description: null,
  weddingId: 'wed-1',
  collectRsvp: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  guestResponses: {
    attending: 10,
    invited: 5,
    declined: 2,
    notInvited: 3,
  },
  estimatedAttendance: 12,
}

describe('EventCard', () => {
  it('renders event info and manage guests button', () => {
    const onEdit = jest.fn()
    const onDelete = jest.fn()
    const onManageGuests = jest.fn()

    render(
      <EventCard
        event={mockEvent}
        onEdit={onEdit}
        onDelete={onDelete}
        onManageGuests={onManageGuests}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={jest.fn()}
      />
    )

    expect(screen.getByText('Ceremony')).toBeInTheDocument()
    expect(screen.getByText('Main Hall')).toBeInTheDocument()
    expect(screen.getByText('May 17th, 2027')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /manage guests|guests/i }))
    expect(onManageGuests).toHaveBeenCalledWith('evt-1')
  })

  it('always shows guest count regardless of collectRsvp', () => {
    const noRsvpEvent: EventWithStats = {
      ...mockEvent,
      collectRsvp: false,
    }

    render(
      <EventCard
        event={noRsvpEvent}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onManageGuests={jest.fn()}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={jest.fn()}
      />
    )

    expect(screen.getByText(/17 of 20 guests invited/)).toBeInTheDocument()
  })

  it('renders the actions dropdown trigger', () => {
    render(
      <EventCard
        event={mockEvent}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onManageGuests={jest.fn()}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={jest.fn()}
      />
    )

    expect(screen.getByRole('button', { name: /event actions/i })).toBeInTheDocument()
  })

  it.each([
    ['14:30', '16:00', '2:30 PM - 4:00 PM'],
    ['14:30', null, 'Starts at 2:30 PM'],
    [null, '16:00', 'Ends at 4:00 PM'],
  ])('formats available event times as %s, %s', (startTime, endTime, expected) => {
    render(
      <EventCard
        event={{ ...mockEvent, startTime, endTime }}
        timeFormat='TWELVE_HOUR'
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onManageGuests={jest.fn()}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={jest.fn()}
      />
    )

    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it('calls RSVP toggle callback when collect RSVP switch is changed', () => {
    const onToggleCollectRsvp = jest.fn()

    render(
      <EventCard
        event={mockEvent}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onManageGuests={jest.fn()}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={onToggleCollectRsvp}
      />
    )

    fireEvent.click(screen.getByRole('switch', { name: /toggle rsvp collection/i }))
    expect(onToggleCollectRsvp).toHaveBeenCalledWith('evt-1', false)
  })
})
