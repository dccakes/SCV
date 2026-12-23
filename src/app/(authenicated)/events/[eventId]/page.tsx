/**
 * Event Page
 *
 * One event with everything attached to it: guests, RSVP questions, checklist
 * and seating.
 */

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { EventDetailClient } from '~/app/(authenicated)/events/_components/event-detail-client'
import {
  summarizeEventSeating,
  summarizeEventTasks,
} from '~/app/(authenicated)/events/_components/event-overview'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import { getRequiredWedding } from '~/server/application/authenticated-route/authenticated-route-data'
import { api } from '~/trpc/server'

type EventDetailPageProps = Readonly<{
  params: Promise<{ eventId: string }>
}>

// Shared by the metadata and the page so one request loads the events once
const loadEvent = cache(async (eventId: string) => {
  await getRequiredWedding()
  const events = (await api.event.getAllByUserIdWithStats()) ?? []
  return { events, event: events.find((item) => item.id === eventId) }
})

export async function generateMetadata({ params }: EventDetailPageProps): Promise<Metadata> {
  const { eventId } = await params
  const { event } = await loadEvent(eventId)
  return { title: event?.name ?? 'Event' }
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { eventId } = await params
  const { events, event } = await loadEvent(eventId)
  if (!event) notFound()

  const [tasks, seatingChart] = await Promise.all([
    api.task.list({ eventId }),
    api.seating.getChart({ eventId }),
  ])

  return (
    <>
      <DashboardTopbar title={event.name} showManagementActions={false} />
      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6'>
        <EventDetailClient
          eventId={eventId}
          initialEvents={events}
          tasks={summarizeEventTasks(tasks)}
          seating={summarizeEventSeating(seatingChart)}
        />
      </main>
    </>
  )
}
