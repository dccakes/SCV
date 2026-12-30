/**
 * Events Page
 *
 * Displays all events for the current user's wedding.
 * Events are ordered by creation date (oldest first).
 */

import type { Metadata } from 'next'

import { eventsMainClassName } from '~/app/(authenicated)/events/_components/events-layout'
import { EventsPageClient } from '~/app/(authenicated)/events/_components/events-page-client'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import { WorkspacePage } from '~/components/layout/workspace-boundary'
import { getRequiredWedding } from '~/server/application/authenticated-route/authenticated-route-data'
import { api } from '~/trpc/server'

export const metadata: Metadata = {
  title: 'Events',
  description: 'Manage your wedding events and ceremonies',
}

type EventsPageSearchParams = {
  eventId?: string
  tab?: string
}

export default async function EventsPage(props: {
  searchParams?: Promise<EventsPageSearchParams>
}) {
  const searchParams = (await props.searchParams) ?? {}
  const wedding = await getRequiredWedding()
  const initialEvents = await api.event.getAllByUserIdWithStats()

  return (
    <WorkspacePage weddingId={wedding.id}>
      <DashboardTopbar title='Events' showManagementActions={false} />
      <main className={eventsMainClassName}>
        <EventsPageClient
          initialEvents={initialEvents ?? []}
          timeFormat={wedding.timeFormat}
          initialRsvpEventId={searchParams.tab === 'rsvps' ? searchParams.eventId : undefined}
        />
      </main>
    </WorkspacePage>
  )
}
