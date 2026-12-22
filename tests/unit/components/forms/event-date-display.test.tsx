import { render, screen } from '@testing-library/react'

import { EventCard } from '~/app/(authenicated)/events/_components/event-card'
import { ModernEventForm } from '~/components/forms/event/modern-event-form'
import WeddingSettingsForm from '~/components/forms/wedding-settings-form'
import type { EventWithStats } from '~/server/domains/event/event.types'

jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }))
jest.mock('~/trpc/react', () => ({
  api: {
    useUtils: () => ({}),
    wedding: { updateDetails: { useMutation: () => ({ mutate: jest.fn(), isPending: false }) } },
  },
}))

const event = {
  id: 'event-1',
  name: 'Ceremony',
  date: new Date('2027-06-13T00:00:00.000Z'),
  collectRsvp: false,
  allowTagAlongs: false,
  guestResponses: { invited: 0, attending: 0, declined: 0, notInvited: 0 },
} as unknown as EventWithStats

// jest.config.ts runs tests west of UTC, where midnight UTC is still the previous day.
describe('event dates west of UTC', () => {
  it('shows the entered day in the event edit form', () => {
    render(
      <ModernEventForm
        mode='edit'
        open
        event={event}
        onOpenChange={jest.fn()}
        onSubmit={jest.fn()}
      />
    )
    expect(screen.getByText('June 13th, 2027')).toBeInTheDocument()
  })

  it('shows the entered day on the event card', () => {
    render(
      <EventCard
        event={event}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onManageGuests={jest.fn()}
        onManageQuestions={jest.fn()}
        onToggleCollectRsvp={jest.fn()}
      />
    )
    expect(screen.getByText('June 13th, 2027')).toBeInTheDocument()
  })

  it('shows the entered day in settings', () => {
    render(
      <WeddingSettingsForm
        initialData={{
          groomFirstName: 'Alex',
          groomLastName: 'Kim',
          brideFirstName: 'Sam',
          brideLastName: 'Lee',
          weddingDate: '2027-06-13T00:00:00.000Z',
        }}
      />
    )
    expect(screen.getByText('June 13, 2027')).toBeInTheDocument()
  })
})
