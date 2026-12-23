'use client'

/**
 * Event page: one event with everything attached to it.
 *
 * Each piece of planning is an EventSectionCard. New kinds (a menu, a day of
 * schedule) are added as another card in the grid.
 */

import {
  Armchair,
  ClipboardList,
  Clock,
  Info,
  ListChecks,
  MapPin,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { DeleteEventDialog } from '~/app/(authenicated)/events/_components/delete-event-dialog'
import {
  type EventSeatingSummary,
  type EventTaskSummary,
  formatEventDate,
  sortEventsByDate,
} from '~/app/(authenicated)/events/_components/event-overview'
import { EventSectionCard } from '~/app/(authenicated)/events/_components/event-section-card'
import { ManageEventGuestsDialog } from '~/app/(authenicated)/events/_components/manage-event-guests-dialog'
import { ManageEventQuestionsDialog } from '~/app/(authenicated)/events/_components/manage-event-questions-dialog'
import { useEventMutations } from '~/app/(authenicated)/events/_components/use-event-mutations'
import {
  type EventFormData,
  transformToServerInput,
} from '~/components/forms/event/event-form.schema'
import { ModernEventForm } from '~/components/forms/event/modern-event-form'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import { cn } from '~/lib/utils'
import type { EventWithStats } from '~/server/domains/event/event.types'
import { api } from '~/trpc/react'

const QUESTION_PREVIEW_COUNT = 3

type EventDetailClientProps = Readonly<{
  eventId: string
  initialEvents: EventWithStats[]
  tasks: EventTaskSummary
  seating: EventSeatingSummary
}>

type OpenDialog = 'edit' | 'delete' | 'guests' | 'questions' | null

export function EventDetailClient({
  eventId,
  initialEvents,
  tasks,
  seating,
}: EventDetailClientProps) {
  const router = useRouter()
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null)
  const closeDialog = () => setOpenDialog(null)

  const { data: events = initialEvents } = api.event.getAllByUserIdWithStats.useQuery(undefined, {
    initialData: initialEvents,
    staleTime: 30_000,
  })

  const { updateEvent, deleteEvent, toggleCollectRsvp, togglingRsvpEventId } = useEventMutations({
    onUpdated: () => {
      closeDialog()
      // The page title is rendered on the server
      router.refresh()
    },
    onDeleted: () => router.push('/events'),
  })

  // The initial copy keeps the page in place while a deleted event navigates away
  const event =
    events.find((item) => item.id === eventId) ?? initialEvents.find((item) => item.id === eventId)
  if (!event) return null

  const handleUpdateEvent = async (data: EventFormData) => {
    await updateEvent.mutateAsync({ eventId, ...transformToServerInput(data) })
  }

  const handleGuestsDialogChange = (open: boolean) => {
    if (open) return
    closeDialog()
    // Seating counts depend on who is invited and are rendered on the server
    router.refresh()
  }

  return (
    <div className='flex flex-col gap-5 md:gap-6'>
      <EventSwitcher events={sortEventsByDate(events)} currentEventId={eventId} />

      <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-3'>
        <EventFacts event={event} />
        <div className='flex items-center gap-2'>
          <Button type='button' variant='outline' onClick={() => setOpenDialog('edit')}>
            <Pencil className='mr-2 h-4 w-4' aria-hidden='true' />
            Edit event
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='Delete event'
            onClick={() => setOpenDialog('delete')}
          >
            <Trash2 className='h-4 w-4 text-destructive' aria-hidden='true' />
          </Button>
        </div>
      </div>

      <h2 className='font-display text-2xl md:text-3xl'>Everything for this event</h2>

      <div className='grid gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3'>
        <GuestsSection event={event} onManage={() => setOpenDialog('guests')} />
        <QuestionsSection
          event={event}
          isToggling={togglingRsvpEventId === eventId}
          onToggle={(collectRsvp) => toggleCollectRsvp(eventId, collectRsvp)}
          onManage={() => setOpenDialog('questions')}
        />
        <ChecklistSection eventId={eventId} tasks={tasks} />
        <SeatingSection eventId={eventId} seating={seating} />
        <DetailsSection event={event} />
      </div>

      {openDialog === 'edit' ? (
        <ModernEventForm
          mode='edit'
          open
          onOpenChange={(open) => !open && closeDialog()}
          onSubmit={handleUpdateEvent}
          event={event}
          isSubmitting={updateEvent.isPending}
        />
      ) : null}
      {openDialog === 'delete' ? (
        <DeleteEventDialog
          eventName={event.name}
          isDeleting={deleteEvent.isPending}
          onConfirm={() => deleteEvent.mutate({ eventId })}
          onClose={closeDialog}
        />
      ) : null}
      {openDialog === 'guests' ? (
        <ManageEventGuestsDialog event={event} open onOpenChange={handleGuestsDialogChange} />
      ) : null}
      {openDialog === 'questions' ? (
        <ManageEventQuestionsDialog
          event={event}
          open
          onOpenChange={(open) => !open && closeDialog()}
        />
      ) : null}
    </div>
  )
}

function EventSwitcher({
  events,
  currentEventId,
}: Readonly<{ events: EventWithStats[]; currentEventId: string }>) {
  return (
    <nav
      aria-label='Wedding events'
      className='grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4'
    >
      {events.map((event) => {
        const isCurrent = event.id === currentEventId
        return (
          <Link
            key={event.id}
            href={`/events/${event.id}`}
            aria-current={isCurrent ? 'page' : undefined}
            className={cn(
              'min-w-0 rounded-xl border px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              isCurrent ? 'border-primary bg-card ring-1 ring-primary' : 'hover:bg-accent'
            )}
          >
            <span className='block truncate font-semibold text-sm'>{event.name}</span>
            <span className='block text-muted-foreground text-xs'>
              {formatEventDate(event.date, 'short')}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

function EventFacts({ event }: Readonly<{ event: EventWithStats }>) {
  const time = [event.startTime, event.endTime].filter(Boolean).join(' to ')
  const { attending, invited } = event.guestResponses

  return (
    <ul className='flex flex-wrap items-center gap-x-5 gap-y-2 text-muted-foreground text-sm'>
      <li className='flex items-center gap-1.5'>
        <Clock className='h-4 w-4 shrink-0' aria-hidden='true' />
        {time || 'Time not set'}
      </li>
      <li className='flex items-center gap-1.5'>
        <MapPin className='h-4 w-4 shrink-0' aria-hidden='true' />
        {event.venue ?? 'Venue not set'}
      </li>
      <li className='flex items-center gap-1.5'>
        <Users className='h-4 w-4 shrink-0' aria-hidden='true' />
        {attending} attending, {invited} waiting to reply
      </li>
    </ul>
  )
}

function SectionLink({ href, children }: Readonly<{ href: string; children: string }>) {
  return (
    <Button asChild variant='outline'>
      <Link href={href}>{children}</Link>
    </Button>
  )
}

function GuestsSection({
  event,
  onManage,
}: Readonly<{ event: EventWithStats; onManage: () => void }>) {
  const { attending, invited, declined, notInvited } = event.guestResponses
  const totalInvited = attending + invited + declined
  const totalGuests = totalInvited + notInvited

  if (totalGuests === 0) {
    return (
      <EventSectionCard
        title='Guests'
        icon={Users}
        className='lg:col-span-2'
        action={<SectionLink href='/guest-list'>Go to guest list</SectionLink>}
      >
        <p className='text-muted-foreground'>
          Add people to your guest list, then choose who to invite to this event.
        </p>
      </EventSectionCard>
    )
  }

  const replies = [
    { label: 'Attending', count: attending },
    { label: 'Waiting to reply', count: invited },
    { label: 'Declined', count: declined },
  ]

  return (
    <EventSectionCard
      title='Guests'
      icon={Users}
      className='lg:col-span-2'
      action={
        <Button type='button' onClick={onManage}>
          Manage guests
        </Button>
      }
    >
      <dl className='mb-3 grid grid-cols-3 gap-3'>
        {replies.map(({ label, count }) => (
          <div key={label} className='flex flex-col-reverse justify-end'>
            <dt className='text-muted-foreground text-xs md:text-sm'>{label}</dt>
            <dd className='font-display text-4xl leading-tight'>{count}</dd>
          </div>
        ))}
      </dl>
      <p className='text-muted-foreground'>
        {`${totalInvited} of ${totalGuests} guests invited`}
        {totalInvited > 0 ? `, about ${event.estimatedAttendance} expected to come` : null}
      </p>
    </EventSectionCard>
  )
}

function QuestionsSection({
  event,
  isToggling,
  onToggle,
  onManage,
}: Readonly<{
  event: EventWithStats
  isToggling: boolean
  onToggle: (collectRsvp: boolean) => void
  onManage: () => void
}>) {
  const questions = event.questions ?? []
  const hiddenCount = questions.length - QUESTION_PREVIEW_COUNT
  const switchId = `${event.id}-collect-rsvp`

  return (
    <EventSectionCard
      title='RSVP questions'
      icon={ClipboardList}
      action={
        event.collectRsvp ? (
          <Button type='button' variant='outline' onClick={onManage}>
            {questions.length > 0 ? 'Manage questions' : 'Add questions'}
          </Button>
        ) : null
      }
    >
      <div className='mb-3 flex min-h-11 items-center justify-between gap-3 border-b pb-3'>
        <label htmlFor={switchId}>Collect RSVPs</label>
        <Switch
          id={switchId}
          checked={event.collectRsvp}
          onCheckedChange={onToggle}
          disabled={isToggling}
        />
      </div>
      {!event.collectRsvp ? (
        <p className='text-muted-foreground'>
          RSVPs are off. Turn them on to let guests reply and to ask them questions.
        </p>
      ) : questions.length === 0 ? (
        <p className='text-muted-foreground'>
          Guests can reply. Ask them anything else you need to know, like a song request.
        </p>
      ) : (
        <>
          <ul className='space-y-1.5'>
            {questions.slice(0, QUESTION_PREVIEW_COUNT).map((question) => (
              <li key={question.id} className='line-clamp-2'>
                {question.text}
              </li>
            ))}
          </ul>
          {hiddenCount > 0 ? (
            <p className='mt-1.5 text-muted-foreground'>and {hiddenCount} more</p>
          ) : null}
        </>
      )}
    </EventSectionCard>
  )
}

function ChecklistSection({
  eventId,
  tasks,
}: Readonly<{ eventId: string; tasks: EventTaskSummary }>) {
  const hasTasks = tasks.total > 0

  return (
    <EventSectionCard
      title='Checklist'
      icon={ListChecks}
      action={
        <SectionLink href={`/checklist?eventId=${eventId}`}>
          {hasTasks ? 'Open checklist' : 'Add tasks'}
        </SectionLink>
      }
    >
      {hasTasks ? (
        <>
          <p className='text-muted-foreground'>
            {`${tasks.completed} of ${tasks.total} tasks done`}
          </p>
          {tasks.next.length > 0 ? (
            <ul aria-label='Next tasks' className='mt-2 space-y-1.5'>
              {tasks.next.map((task) => (
                <li key={task.id} className='line-clamp-2'>
                  {task.title}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className='text-muted-foreground'>Keep track of what this event still needs.</p>
      )}
    </EventSectionCard>
  )
}

function SeatingSection({
  eventId,
  seating,
}: Readonly<{ eventId: string; seating: EventSeatingSummary }>) {
  const hasTables = seating.tables > 0

  return (
    <EventSectionCard
      title='Seating chart'
      icon={Armchair}
      action={
        <SectionLink href={`/seating?eventId=${eventId}`}>
          {hasTables ? 'Open seating chart' : 'Add tables'}
        </SectionLink>
      }
    >
      {hasTables ? (
        <>
          <p>{`${seating.seated} of ${seating.guests} guests have a seat`}</p>
          <p className='text-muted-foreground'>
            {seating.tables} {seating.tables === 1 ? 'table' : 'tables'}
          </p>
        </>
      ) : (
        <p className='text-muted-foreground'>Set up your tables and decide who sits together.</p>
      )}
    </EventSectionCard>
  )
}

function DetailsSection({ event }: Readonly<{ event: EventWithStats }>) {
  return (
    <EventSectionCard title='Details' icon={Info}>
      <dl className='space-y-3'>
        <div>
          <dt className='text-muted-foreground text-xs'>Date</dt>
          <dd>{formatEventDate(event.date, 'long')}</dd>
        </div>
        <div>
          <dt className='text-muted-foreground text-xs'>Attire</dt>
          <dd className={cn(!event.attire && 'text-muted-foreground')}>
            {event.attire ?? 'Attire not set'}
          </dd>
        </div>
        <div>
          <dt className='text-muted-foreground text-xs'>Description</dt>
          <dd className={cn('whitespace-pre-line', !event.description && 'text-muted-foreground')}>
            {event.description ?? 'No description yet'}
          </dd>
        </div>
      </dl>
    </EventSectionCard>
  )
}
