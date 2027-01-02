'use client'

import { ArrowUpRight, CalendarIcon, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useCanEdit } from '~/components/contexts/workspace-capabilities-context'
import { WeddingEventSkeleton } from '~/components/settings/wedding-event-skeleton'
import {
  selectAutomaticWeddingEvent,
  selectWeddingEvent,
} from '~/server/shared/wedding-event.rules'
import { api } from '~/trpc/react'

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })

export function WeddingEventSettings() {
  const canEdit = useCanEdit()
  const router = useRouter()
  const utils = api.useUtils()
  const {
    data: events = [],
    isLoading,
    isLoadingError,
    isRefetchError,
    isFetching,
    refetch,
  } = api.event.getAllByUserId.useQuery(undefined, { staleTime: 0 })
  const chooseWeddingEvent = api.event.chooseWeddingEvent.useMutation({
    onSuccess: async (_, { eventId }) => {
      // Keep the confirmed choice visible even if the subsequent refresh fails.
      utils.event.getAllByUserId.setData(undefined, (current) =>
        current?.map((event) => ({ ...event, isWeddingEvent: event.id === eventId }))
      )
      await Promise.all([
        utils.event.invalidate(),
        utils.wedding.getDetails.invalidate(),
        utils.dashboard.getForActiveWorkspace.invalidate(),
        utils.milestone.getAll.invalidate(),
      ])
      router.refresh()
      toast.success('Wedding event updated')
    },
    onError: (error) =>
      toast.error('Could not update the wedding event', { description: error.message }),
  })

  if (isLoading) return <WeddingEventSkeleton />

  const selected = selectWeddingEvent(events)
  const automatic = selectAutomaticWeddingEvent(events)
  const hasEvents = events.length > 0

  return (
    <section
      id='wedding-event'
      aria-labelledby='wedding-event-title'
      className='scroll-mt-6 space-y-4 rounded-lg border border-border/90 bg-card/85 p-5'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3
          id='wedding-event-title'
          className='font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'
        >
          Wedding event
        </h3>
        {!isLoadingError && (hasEvents || canEdit) && (
          <Link
            href={selected ? `/events#event-${selected.id}` : '/events'}
            className='inline-flex items-center gap-1 font-medium text-primary text-sm hover:underline'
          >
            {hasEvents ? 'View in Events' : 'Create an event'}
            <ArrowUpRight className='size-4' aria-hidden='true' />
          </Link>
        )}
      </div>
      {isRefetchError && (
        <p role='status' className='text-muted-foreground text-sm'>
          Could not refresh your events. Showing the last known details.{' '}
          <button
            type='button'
            disabled={isFetching}
            onClick={() => void refetch()}
            className='font-medium text-primary underline underline-offset-2'
          >
            Try again
          </button>
        </p>
      )}
      {isLoadingError ? (
        <p className='text-destructive text-sm'>
          Unable to load your events. Refresh to try again.
        </p>
      ) : !hasEvents ? (
        <p className='text-muted-foreground text-sm'>
          {canEdit
            ? 'Create an event to set the date and venue on your dashboard and invitations.'
            : 'No events yet.'}
        </p>
      ) : (
        <>
          {canEdit ? (
            <>
              <p id='wedding-event-help' className='text-muted-foreground text-sm'>
                This event sets the date and venue on your dashboard and invitations. Changes save
                automatically.
              </p>
              <select
                aria-labelledby='wedding-event-title'
                aria-describedby='wedding-event-help'
                className='ui-field h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm'
                value={selected?.isWeddingEvent ? selected.id : ''}
                disabled={chooseWeddingEvent.isPending}
                onChange={(event) =>
                  chooseWeddingEvent.mutate({ eventId: event.target.value || null })
                }
              >
                <option value=''>
                  {automatic
                    ? `Automatic · ${automatic.name}`
                    : selected
                      ? 'Automatic · No match'
                      : 'Choose a wedding event'}
                </option>
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                    {event.date ? ` · ${formatDate(event.date)}` : ''}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className='text-sm'>{selected?.name ?? 'No wedding event chosen yet.'}</p>
          )}
          {selected && (
            <dl className='grid gap-3 sm:grid-cols-2'>
              <div className='rounded-md border border-border/70 bg-muted/20 p-3'>
                <dt className='mb-1 font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
                  Date
                </dt>
                <dd className='flex items-center gap-2 text-sm'>
                  <CalendarIcon className='size-4 shrink-0 text-foreground/60' />
                  {selected.date ? formatDate(selected.date) : 'No date set'}
                </dd>
              </div>
              <div className='min-w-0 rounded-md border border-border/70 bg-muted/20 p-3'>
                <dt className='mb-1 font-mono text-[0.62rem] text-foreground/55 uppercase tracking-widest'>
                  Venue
                </dt>
                <dd className='flex items-center gap-2 text-sm [overflow-wrap:anywhere]'>
                  <MapPin className='size-4 shrink-0 text-foreground/60' />
                  {selected.venue || 'No venue set'}
                </dd>
              </div>
            </dl>
          )}
        </>
      )}
    </section>
  )
}
