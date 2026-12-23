import { act, fireEvent, render, screen, within } from '@testing-library/react'

import { EventDetailClient } from '~/app/(authenicated)/events/_components/event-detail-client'
import type { EventWithStats } from '~/server/domains/event/event.types'

type MutationOptions = { onSuccess?: (data: unknown) => unknown }

const mockPush = jest.fn()
const mockRefresh = jest.fn()
const mockUseQuery = jest.fn()
const mockToggle = jest.fn()
const mockDelete = jest.fn()
let mockDeleteOptions: MutationOptions = {}
let mockUpdateOptions: MutationOptions = {}

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}))

jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({ event: { getAllByUserIdWithStats: { setData: jest.fn() } } }),
    event: {
      getAllByUserIdWithStats: { useQuery: () => mockUseQuery() },
      update: {
        useMutation: (options: MutationOptions) => {
          mockUpdateOptions = options
          return { mutateAsync: jest.fn(), isPending: false }
        },
      },
      delete: {
        useMutation: (options: MutationOptions) => {
          mockDeleteOptions = options
          return { mutate: mockDelete, isPending: false }
        },
      },
      updateCollectRsvp: { useMutation: () => ({ mutate: mockToggle, isPending: false }) },
    },
  },
}))

jest.mock('~/components/forms/event/modern-event-form', () => ({
  ModernEventForm: ({ event }: { event: { name: string } }) => <div>Editing {event.name}</div>,
}))
jest.mock('~/app/(authenicated)/events/_components/manage-event-guests-dialog', () => ({
  ManageEventGuestsDialog: ({ onOpenChange }: { onOpenChange: (open: boolean) => void }) => (
    <button type='button' onClick={() => onOpenChange(false)}>
      Close guests dialog
    </button>
  ),
}))
jest.mock('~/app/(authenicated)/events/_components/manage-event-questions-dialog', () => ({
  ManageEventQuestionsDialog: () => <div>Questions dialog</div>,
}))

const ceremony: EventWithStats = {
  id: 'evt-1',
  name: 'Ceremony',
  date: new Date('2027-05-17T00:00:00.000Z'),
  startTime: '4:00 PM',
  endTime: '5:00 PM',
  venue: 'Main Hall',
  attire: null,
  description: null,
  weddingId: 'wed-1',
  collectRsvp: true,
  allowTagAlongs: false,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  guestResponses: { attending: 10, invited: 5, declined: 2, notInvited: 3 },
  estimatedAttendance: 12,
  questions: [],
}
const brunch: EventWithStats = {
  ...ceremony,
  id: 'evt-2',
  name: 'Brunch',
  date: null,
}

const renderEvent = (
  overrides: Partial<EventWithStats> = {},
  props: Partial<React.ComponentProps<typeof EventDetailClient>> = {}
) => {
  const events = [{ ...ceremony, ...overrides }, brunch]
  mockUseQuery.mockReturnValue({ data: events })
  return render(
    <EventDetailClient
      eventId='evt-1'
      initialEvents={events}
      tasks={{ total: 4, completed: 1, next: [{ id: 't1', title: 'Book the band' }] }}
      seating={{ tables: 2, seated: 9, guests: 15 }}
      {...props}
    />
  )
}

const section = (name: string) => within(screen.getByRole('region', { name }))

describe('EventDetailClient', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('switches between events and marks the open one', () => {
    renderEvent()

    const nav = within(screen.getByRole('navigation', { name: 'Wedding events' }))
    expect(nav.getByRole('link', { name: /ceremony/i })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: /brunch/i })).toHaveAttribute('href', '/events/evt-2')
    expect(nav.getByRole('link', { name: /brunch/i })).not.toHaveAttribute('aria-current')
  })

  it('shows guest replies and opens guest management', () => {
    renderEvent()

    expect(section('Guests').getByText(/^17 of 20 guests invited/)).toBeInTheDocument()
    fireEvent.click(section('Guests').getByRole('button', { name: 'Manage guests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close guests dialog' }))
    // Seating counts come from the server, so they must be refreshed after invites change
    expect(mockRefresh).toHaveBeenCalled()
  })

  it('links the checklist and seating chart to this event', () => {
    renderEvent()

    expect(section('Checklist').getByText('1 of 4 tasks done')).toBeInTheDocument()
    expect(section('Checklist').getByText('Book the band')).toBeInTheDocument()
    expect(section('Checklist').getByRole('link')).toHaveAttribute(
      'href',
      '/checklist?eventId=evt-1'
    )
    expect(section('Seating chart').getByText('9 of 15 guests have a seat')).toBeInTheDocument()
    expect(section('Seating chart').getByRole('link')).toHaveAttribute(
      'href',
      '/seating?eventId=evt-1'
    )
  })

  it('invites the couple to start sections that are still empty', () => {
    renderEvent(
      { guestResponses: { attending: 0, invited: 0, declined: 0, notInvited: 0 } },
      {
        tasks: { total: 0, completed: 0, next: [] },
        seating: { tables: 0, seated: 0, guests: 0 },
      }
    )

    expect(section('Guests').getByRole('link', { name: 'Go to guest list' })).toBeInTheDocument()
    expect(section('Checklist').getByRole('link', { name: 'Add tasks' })).toBeInTheDocument()
    expect(section('Seating chart').getByRole('link', { name: 'Add tables' })).toBeInTheDocument()
  })

  it('turns RSVPs on from the questions section', () => {
    renderEvent({ collectRsvp: false })

    const rsvps = section('RSVP questions')
    expect(rsvps.queryByRole('button', { name: /questions/i })).not.toBeInTheDocument()
    fireEvent.click(rsvps.getByRole('switch', { name: 'Collect RSVPs' }))
    expect(mockToggle).toHaveBeenCalledWith({ eventId: 'evt-1', collectRsvp: true })
  })

  it('opens question management when RSVPs are on', () => {
    renderEvent()

    fireEvent.click(section('RSVP questions').getByRole('button', { name: 'Add questions' }))
    expect(screen.getByText('Questions dialog')).toBeInTheDocument()
  })

  it('edits the event and refreshes the page title', async () => {
    renderEvent()

    fireEvent.click(screen.getByRole('button', { name: 'Edit event' }))
    expect(screen.getByText('Editing Ceremony')).toBeInTheDocument()
    await act(async () => {
      await mockUpdateOptions.onSuccess?.({ ...ceremony, name: 'Vows' })
    })
    expect(mockRefresh).toHaveBeenCalled()
    expect(screen.queryByText('Editing Ceremony')).not.toBeInTheDocument()
  })

  it('confirms before deleting, then returns to the events list', async () => {
    renderEvent()

    fireEvent.click(screen.getByRole('button', { name: 'Delete event' }))
    expect(mockDelete).not.toHaveBeenCalled()
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete Event' })
    )
    expect(mockDelete).toHaveBeenCalledWith({ eventId: 'evt-1' })
    await act(async () => {
      await mockDeleteOptions.onSuccess?.('evt-1')
    })
    expect(mockPush).toHaveBeenCalledWith('/events')
  })
})
