import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { ModernEventForm } from '~/components/forms/event/modern-event-form'
import type { Event } from '~/server/domains/event/event.types'

const event: Event = {
  id: 'evt-1',
  name: 'Reception',
  date: new Date('2099-07-12T00:00:00.000Z'),
  startTime: null,
  endTime: null,
  venue: null,
  attire: null,
  description: null,
  weddingId: 'wed-1',
  collectRsvp: false,
  allowTagAlongs: false,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
}

// Run with TZ=America/New_York to exercise the timezones where this once failed
describe('ModernEventForm date', () => {
  it('keeps the event on the same day when another field is edited', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined)
    render(
      <ModernEventForm
        mode='edit'
        open
        onOpenChange={jest.fn()}
        onSubmit={onSubmit}
        event={event}
      />
    )

    expect(screen.getByText('July 12th, 2099')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: 'Party' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update Event' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ eventName: 'Party', date: '2099-07-12' })
  })
})
