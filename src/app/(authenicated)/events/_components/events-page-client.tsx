'use client'

/**
 * Events Page Client Component
 *
 * Displays list of events for the wedding.
 * Client component to enable interactivity (create/edit/delete).
 */

import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { DeleteEventDialog } from '~/app/(authenicated)/events/_components/delete-event-dialog'
import { EventCard } from '~/app/(authenicated)/events/_components/event-card'
import { sortEventsByDate } from '~/app/(authenicated)/events/_components/event-overview'
import { ManageEventGuestsDialog } from '~/app/(authenicated)/events/_components/manage-event-guests-dialog'
import { ManageEventQuestionsDialog } from '~/app/(authenicated)/events/_components/manage-event-questions-dialog'
import { ManageGeneralQuestionsDialog } from '~/app/(authenicated)/events/_components/manage-general-questions-dialog'
import { useEventMutations } from '~/app/(authenicated)/events/_components/use-event-mutations'
import {
  type EventFormData,
  transformToServerInput,
} from '~/components/forms/event/event-form.schema'
import { ModernEventForm } from '~/components/forms/event/modern-event-form'
import { Button } from '~/components/ui/button'
import type { EventWithStats } from '~/server/domains/event/event.types'
import { api } from '~/trpc/react'

type EventsPageClientProps = Readonly<{
  initialEvents: EventWithStats[]
}>

export function EventsPageClient({ initialEvents }: EventsPageClientProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventWithStats | undefined>(undefined)
  const [deletingEvent, setDeletingEvent] = useState<EventWithStats | undefined>(undefined)
  const [managingGuestsEvent, setManagingGuestsEvent] = useState<EventWithStats | undefined>(
    undefined
  )
  const [managingQuestionsEventId, setManagingQuestionsEventId] = useState<string | null>(null)
  const [managingGeneralQuestions, setManagingGeneralQuestions] = useState(false)
  const utils = api.useUtils()

  // Fetch events with RSVP statistics
  const { data: events = initialEvents, isLoading } = api.event.getAllByUserIdWithStats.useQuery(
    undefined,
    {
      initialData: initialEvents,
      staleTime: 30_000,
    }
  )

  // Website-level general questions (note to couple, children, etc.)
  const { data: websiteQuestions = null } = api.question.getWebsiteQuestions.useQuery(undefined, {
    staleTime: 30_000,
  })

  const createEvent = api.event.create.useMutation({
    onSuccess: async () => {
      // Wait for data to refetch before closing dialog
      await utils.event.getAllByUserIdWithStats.invalidate()
      toast.success('Event created', {
        description: 'Your event has been created successfully.',
      })
      setIsCreateDialogOpen(false)
    },
    onError: (error) => {
      toast.error('Error creating event', {
        description: error.message,
      })
    },
  })

  const { updateEvent, deleteEvent, toggleCollectRsvp, togglingRsvpEventId } = useEventMutations({
    onUpdated: () => setEditingEvent(undefined),
    onDeleted: () => setDeletingEvent(undefined),
  })

  const handleCreateEvent = async (data: EventFormData) => {
    await createEvent.mutateAsync(transformToServerInput(data))
  }

  const handleUpdateEvent = async (data: EventFormData) => {
    if (!editingEvent) return
    await updateEvent.mutateAsync({
      eventId: editingEvent.id,
      ...transformToServerInput(data),
    })
  }

  const handleEditEvent = useCallback(
    (eventId: string) => {
      const eventToEdit = events.find((event) => event.id === eventId)
      if (!eventToEdit) return
      setEditingEvent(eventToEdit)
    },
    [events]
  )

  const handleDeleteEvent = useCallback(
    (eventId: string) => {
      const eventToDelete = events.find((event) => event.id === eventId)
      if (!eventToDelete) return
      setDeletingEvent(eventToDelete)
    },
    [events]
  )

  const handleManageGuests = useCallback(
    (eventId: string) => {
      const eventToManage = events.find((event) => event.id === eventId)
      if (!eventToManage) return
      setManagingGuestsEvent(eventToManage)
    },
    [events]
  )

  const handleManageQuestions = useCallback((eventId: string) => {
    setManagingQuestionsEventId(eventId)
  }, [])

  const managingQuestionsEvent =
    managingQuestionsEventId === null
      ? undefined
      : events.find((event) => event.id === managingQuestionsEventId)

  const generalQuestionsButton = (
    <Button
      type='button'
      variant='outline'
      size='sm'
      onClick={() => setManagingGeneralQuestions(true)}
      disabled={websiteQuestions === null}
    >
      General RSVP questions
    </Button>
  )

  const generalQuestionsDialog =
    managingGeneralQuestions && websiteQuestions ? (
      <ManageGeneralQuestionsDialog
        websiteId={websiteQuestions.websiteId}
        isRsvpEnabled={websiteQuestions.isRsvpEnabled}
        questions={websiteQuestions.questions}
        open
        onOpenChange={(open) => !open && setManagingGeneralQuestions(false)}
      />
    ) : null

  // Show loading state
  if (isLoading && initialEvents.length === 0) {
    return (
      <div className='flex items-center justify-center py-12'>
        <p className='text-muted-foreground text-sm'>Loading events...</p>
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <>
        <div className='flex flex-col items-center gap-5 py-20 text-center'>
          <div className='flex h-16 w-16 items-center justify-center rounded-full border border-border/80 bg-muted/50'>
            <span className='text-2xl opacity-50' aria-hidden='true'>
              ☷
            </span>
          </div>
          <div className='max-w-sm'>
            <p className='font-serif text-xl text-foreground'>No events yet</p>
            <p className='mt-2 font-mono text-[0.65rem] text-foreground/55 leading-relaxed tracking-wider'>
              Get started by creating your first wedding event. Add ceremonies, receptions,
              rehearsal dinners, and more.
            </p>
          </div>
          <div className='flex flex-wrap items-center justify-center gap-2'>
            <Button
              type='button'
              onClick={() => setIsCreateDialogOpen(true)}
              className='font-mono text-[0.65rem] uppercase tracking-widest'
            >
              Create your first event
            </Button>
            {generalQuestionsButton}
          </div>
        </div>

        {isCreateDialogOpen ? (
          <ModernEventForm
            mode='create'
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
            onSubmit={handleCreateEvent}
            isSubmitting={createEvent.isPending}
          />
        ) : null}

        {generalQuestionsDialog}
      </>
    )
  }

  const sortedEvents = sortEventsByDate(events)

  return (
    <>
      <div className='mb-4 flex items-center justify-between md:mb-6'>
        <p className='text-muted-foreground text-sm'>
          {events.length} {events.length === 1 ? 'event' : 'events'}
        </p>
        <div className='flex items-center gap-2'>
          {generalQuestionsButton}
          <Button onClick={() => setIsCreateDialogOpen(true)} size='sm'>
            <Plus className='mr-2 h-4 w-4' />
            Create Event
          </Button>
        </div>
      </div>

      <div className='grid gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3'>
        {sortedEvents.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onEdit={handleEditEvent}
            onDelete={handleDeleteEvent}
            onManageGuests={handleManageGuests}
            onManageQuestions={handleManageQuestions}
            onToggleCollectRsvp={toggleCollectRsvp}
            isTogglingCollectRsvp={togglingRsvpEventId === event.id}
          />
        ))}
      </div>

      {isCreateDialogOpen ? (
        <ModernEventForm
          mode='create'
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          onSubmit={handleCreateEvent}
          isSubmitting={createEvent.isPending}
        />
      ) : null}

      {editingEvent ? (
        <ModernEventForm
          mode='edit'
          open
          onOpenChange={(open) => !open && setEditingEvent(undefined)}
          onSubmit={handleUpdateEvent}
          event={editingEvent}
          isSubmitting={updateEvent.isPending}
        />
      ) : null}

      {deletingEvent ? (
        <DeleteEventDialog
          eventName={deletingEvent.name}
          isDeleting={deleteEvent.isPending}
          onConfirm={() => deleteEvent.mutate({ eventId: deletingEvent.id })}
          onClose={() => setDeletingEvent(undefined)}
        />
      ) : null}

      {managingGuestsEvent ? (
        <ManageEventGuestsDialog
          event={managingGuestsEvent}
          open
          onOpenChange={(open) => !open && setManagingGuestsEvent(undefined)}
        />
      ) : null}

      {managingQuestionsEvent ? (
        <ManageEventQuestionsDialog
          event={managingQuestionsEvent}
          open
          onOpenChange={(open) => !open && setManagingQuestionsEventId(null)}
        />
      ) : null}

      {generalQuestionsDialog}
    </>
  )
}
