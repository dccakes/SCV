'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import type { Event, EventWithStats } from '~/server/domains/event/event.types'
import { api } from '~/trpc/react'

type UseEventMutationsOptions = {
  onUpdated: () => void
  onDeleted: () => void
}

/**
 * Update, delete and RSVP toggle for an event, shared by the events list and
 * the event page. Each one patches the cached events list on success.
 */
export function useEventMutations({ onUpdated, onDeleted }: UseEventMutationsOptions) {
  const utils = api.useUtils()
  const [togglingRsvpEventId, setTogglingRsvpEventId] = useState<string | null>(null)

  const patchEvents = (patch: (events: EventWithStats[]) => EventWithStats[]) => {
    utils.event.getAllByUserIdWithStats.setData(undefined, (previousEvents) =>
      previousEvents ? patch(previousEvents) : previousEvents
    )
  }

  const updateEvent = api.event.update.useMutation({
    onSuccess: (updatedEvent: Event) => {
      patchEvents((events) =>
        events.map((event) =>
          event.id === updatedEvent.id ? { ...event, ...updatedEvent } : event
        )
      )
      toast.success('Event updated', {
        description: 'Your event has been updated successfully.',
      })
      onUpdated()
    },
    onError: (error) => {
      toast.error('Error updating event', {
        description: error.message,
      })
    },
  })

  const deleteEvent = api.event.delete.useMutation({
    onSuccess: (deletedEventId: string) => {
      patchEvents((events) => events.filter((event) => event.id !== deletedEventId))
      toast.success('Event deleted', {
        description: 'Your event has been deleted successfully.',
      })
      onDeleted()
    },
    onError: (error) => {
      toast.error('Error deleting event', {
        description: error.message,
      })
    },
  })

  const updateCollectRsvp = api.event.updateCollectRsvp.useMutation({
    onSuccess: (updatedEvent) => {
      setTogglingRsvpEventId(null)
      patchEvents((events) =>
        events.map((event) =>
          event.id === updatedEvent.id ? { ...event, collectRsvp: updatedEvent.collectRsvp } : event
        )
      )
      toast.success('RSVP settings updated')
    },
    onError: (error) => {
      setTogglingRsvpEventId(null)
      toast.error('Error updating RSVP settings', {
        description: error.message,
      })
    },
  })

  const { mutate: mutateCollectRsvp } = updateCollectRsvp
  const toggleCollectRsvp = (eventId: string, collectRsvp: boolean) => {
    setTogglingRsvpEventId(eventId)
    mutateCollectRsvp({ eventId, collectRsvp })
  }

  return { updateEvent, deleteEvent, toggleCollectRsvp, togglingRsvpEventId }
}
