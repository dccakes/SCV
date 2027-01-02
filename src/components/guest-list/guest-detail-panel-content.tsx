import { Check, Copy } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { Event } from '~/app/utils/shared-types'
import { useCanEdit } from '~/components/contexts/workspace-capabilities-context'
import { AnswersSection } from '~/components/guest-list/answers-section'
import {
  type HouseholdMemberDraft,
  HouseholdMembersModal,
} from '~/components/guest-list/household-members-modal'
import {
  GuestDetailSection,
  GuestDetailSections,
} from '~/components/guest-list/v2/drawer/guest-detail-sections'
import { Badge } from '~/components/ui/badge'
import { PhoneInput } from '~/components/ui/phone-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select'
import { Slider } from '~/components/ui/slider'
import { LIKELIHOOD_LABELS } from '~/lib/constants'
import { RSVP_STATUS_VALUES } from '~/lib/constants/rsvp'
import type { HouseholdWithGuests } from '~/server/application/dashboard/dashboard.types'
import type { CommunicationLogEntry } from '~/server/domains/communication-log/communication-log.types'
import { api } from '~/trpc/react'
import type { RouterOutputs } from '~/trpc/shared'

export type DrawerDraft = {
  email: string
  phone: string
  address1: string
  address2: string
  city: string
  state: string
  zipCode: string
  country: string
  notes: string
  likelihoodOfAttending: number | null
}

type SelectedEventResponse = {
  id: number
  name: string
  rsvp: string
}

type DraftUpdater = <K extends keyof DrawerDraft>(key: K, value: DrawerDraft[K]) => void

export const getRsvpBadgeClassName = (rsvp: string) => {
  if (rsvp === 'Attending') return 'border-success/35 bg-success/12 text-success'
  if (rsvp === 'Declined') return 'border-destructive/30 bg-destructive/10 text-destructive'
  return 'border-foreground/20 bg-gold/12 text-foreground/80'
}

const getDisplayRsvpForGuest = (
  selectedEventId: string,
  invitations: Array<{ eventId: string; rsvp: string | null }>
) => {
  if (selectedEventId !== 'all') {
    return (
      invitations.find((invitation) => invitation.eventId === selectedEventId)?.rsvp ??
      'Not Invited'
    )
  }

  const responses = invitations.map((invitation) => invitation.rsvp ?? 'Not Invited')
  const hasAttending = responses.includes('Attending')
  const hasDeclined = responses.includes('Declined')

  if (hasAttending && hasDeclined) return 'Mixed'
  if (hasAttending) return 'Attending'
  if (hasDeclined) return 'Declined'
  if (responses.includes('Invited')) return 'Invited'
  return 'Not Invited'
}

const copyToClipboard = async (value: string) => {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      // Fall through to the legacy selection path below.
    }
  }

  const textArea = document.createElement('textarea')
  textArea.value = value
  textArea.setAttribute('readonly', '')
  textArea.style.position = 'fixed'
  textArea.style.opacity = '0'
  document.body.appendChild(textArea)
  textArea.select()
  const copied = document.execCommand('copy')
  document.body.removeChild(textArea)
  return copied
}

type GuestDetailPanelContentProps = {
  selectedHousehold: HouseholdWithGuests
  selectedEventId: string
  events: Event[]
  selectedEventResponses?: SelectedEventResponse[]
  communicationLog: CommunicationLogEntry[]
  householdAnswers: RouterOutputs['question']['getAnswersByHousehold']
  isLoadingAnswers?: boolean
  editingSections: Set<'contactAddress' | 'notes'>
  toggleEditingSection: (section: 'contactAddress' | 'notes') => void
  drawerDraft: DrawerDraft
  setDrawerDraft: Dispatch<SetStateAction<DrawerDraft>>
  rsvpManageHref: string
  onSaveMembers: (nextMembers: HouseholdMemberDraft[]) => Promise<boolean>
  onAddNote?: (message: string) => void
  onDeleteNote?: (noteId: string) => void
  onRequestDelete?: () => void
}

export function GuestDetailPanelContent(props: Readonly<GuestDetailPanelContentProps>) {
  const {
    selectedHousehold,
    selectedEventId,
    events,
    selectedEventResponses,
    communicationLog,
    householdAnswers,
    isLoadingAnswers,
    editingSections,
    toggleEditingSection,
    drawerDraft,
    setDrawerDraft,
    rsvpManageHref,
    onSaveMembers,
    onAddNote,
    onDeleteNote,
    onRequestDelete,
  } = props
  const canEdit = useCanEdit()
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false)
  const [copiedInviteLink, setCopiedInviteLink] = useState(false)
  const generateHouseholdInviteLink = api.householdInvite.generateLink.useMutation()
  const { data: website } = api.website.getByUserId.useQuery()
  const isWebsiteMissing = website === null
  const partyMembers = selectedHousehold.guests.map((guest) => ({
    id: guest.id,
    firstName: guest.firstName,
    lastName: guest.lastName,
    email: guest.email,
    phone: guest.phone,
    tagIds: guest.guestTags?.map((guestTag) => guestTag.tagId) ?? [],
    ageGroup: guest.ageGroup ?? 'ADULT',
    isPrimaryContact: guest.isPrimaryContact,
    isTagAlong: guest.isTagAlong ?? false,
  }))

  const primaryContact = useMemo(
    () => selectedHousehold.guests.find((guest) => guest.isPrimaryContact),
    [selectedHousehold]
  )

  const updateDraft = <K extends keyof DrawerDraft>(key: K, value: DrawerDraft[K]) => {
    setDrawerDraft((draft) => ({ ...draft, [key]: value }))
  }

  const handleCopyHouseholdInviteLink = async () => {
    if (typeof window === 'undefined') return

    try {
      const result = await generateHouseholdInviteLink.mutateAsync({
        householdId: selectedHousehold.id,
      })
      const copied = await copyToClipboard(result.url)
      setCopiedInviteLink(true)
      setTimeout(() => setCopiedInviteLink(false), 2000)
      toast.success(copied ? 'Save-the-date link copied' : 'Save-the-date link ready to copy', {
        description: copied ? undefined : result.url,
      })
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Failed to copy save-the-date link'
      toast.error(message)
    }
  }

  return (
    <div className='space-y-4'>
      <div className='border-border/70 border-b pb-3'>
        <div className='flex items-center gap-2'>
          <span className='flex h-6 w-6 items-center justify-center rounded-full bg-success/12 font-mono text-[0.62rem] text-success'>
            {selectedEventResponses?.every((response) => response.rsvp === 'Attending')
              ? '✓'
              : selectedEventResponses?.some((response) => response.rsvp === 'Declined')
                ? '✕'
                : '…'}
          </span>
          <div>
            <p className='font-medium text-sm'>RSVP Status</p>
            <p className='font-mono text-[0.56rem] text-foreground/55 uppercase tracking-wider'>
              {selectedEventId === 'all' ? 'Across all invitations' : 'For selected event'}
            </p>
          </div>
        </div>
      </div>

      <GuestDetailSections>
        <ContactAddressSection
          isEditing={canEdit && editingSections.has('contactAddress')}
          canEdit={canEdit}
          onToggleEdit={() => toggleEditingSection('contactAddress')}
          drawerDraft={drawerDraft}
          updateDraft={updateDraft}
          primaryContactEmail={primaryContact?.email}
          primaryContactPhone={primaryContact?.phone}
          selectedHousehold={selectedHousehold}
        />

        <GuestDetailSection
          title='Party Members'
          contentClassName='space-y-2'
          actionClassName='-mr-1'
          action={
            canEdit ? (
              <button
                type='button'
                onClick={() => setIsMembersModalOpen(true)}
                className='rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5'
              >
                Manage members
              </button>
            ) : undefined
          }
        >
          <ul className='space-y-2'>
            {partyMembers.map((guest, index) => {
              const matchedGuest = selectedHousehold.guests.find((member) => member.id === guest.id)
              const invitations = matchedGuest?.invitations ?? []
              const rsvp = getDisplayRsvpForGuest(selectedEventId, invitations)

              return (
                <li
                  key={guest.id ?? `${guest.firstName}-${guest.lastName}-${index}`}
                  className='flex items-center justify-between border-border/50 border-b py-2 last:border-b-0'
                >
                  <div>
                    <span>
                      {guest.firstName} {guest.lastName}
                    </span>
                    <p className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-wider'>
                      {(guest.ageGroup ?? 'ADULT').toLowerCase()}
                    </p>
                  </div>
                  <div className='flex items-center gap-1.5'>
                    {guest.isPrimaryContact ? (
                      <Badge variant='secondary' className='text-[0.62rem]'>
                        Primary
                      </Badge>
                    ) : null}
                    <Badge variant='outline' className={getRsvpBadgeClassName(rsvp)}>
                      {rsvp}
                    </Badge>
                  </div>
                </li>
              )
            })}
          </ul>
        </GuestDetailSection>

        {canEdit && (
          <GuestDetailSection
            title='Save the Date'
            contentClassName='space-y-2'
            action={
              <button
                type='button'
                onClick={handleCopyHouseholdInviteLink}
                disabled={generateHouseholdInviteLink.isPending || isWebsiteMissing}
                className='inline-flex items-center gap-1.5 rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5 disabled:pointer-events-none disabled:opacity-50'
              >
                {copiedInviteLink ? (
                  <Check className='h-3.5 w-3.5' aria-hidden='true' />
                ) : (
                  <Copy className='h-3.5 w-3.5' aria-hidden='true' />
                )}
                Copy link
              </button>
            }
          >
            {isWebsiteMissing ? (
              <p className='text-foreground/75 text-sm leading-relaxed'>
                Publish your wedding website first to share save-the-date links.{' '}
                <Link href='/website' className='text-primary underline underline-offset-2'>
                  Publish your website
                </Link>
                .
              </p>
            ) : (
              <p className='text-foreground/75 text-sm leading-relaxed'>
                Share a household-specific link that opens the save-the-date and lets this party
                update their mailing details.
              </p>
            )}
          </GuestDetailSection>
        )}

        <AttendanceLikelihoodSection
          canEdit={canEdit}
          value={drawerDraft.likelihoodOfAttending}
          onChange={(val) => updateDraft('likelihoodOfAttending', val)}
        />

        <EventInvitationsSection
          selectedHousehold={selectedHousehold}
          selectedEventId={selectedEventId}
          events={events}
          rsvpManageHref={rsvpManageHref}
        />

        <AnswersSection answers={householdAnswers} isLoading={isLoadingAnswers} />

        <NotesSection
          isEditing={canEdit && editingSections.has('notes')}
          canEdit={canEdit}
          onToggleEdit={() => toggleEditingSection('notes')}
          notes={selectedHousehold.notes}
          draftNotes={drawerDraft.notes}
          updateDraft={updateDraft}
        />

        <CommunicationLogSection
          entries={communicationLog}
          onAddNote={canEdit ? onAddNote : undefined}
          onDeleteNote={canEdit ? onDeleteNote : undefined}
        />
      </GuestDetailSections>

      {canEdit && (
        <HouseholdMembersModal
          open={isMembersModalOpen}
          onOpenChange={setIsMembersModalOpen}
          members={partyMembers}
          onSave={onSaveMembers}
        />
      )}

      {canEdit && onRequestDelete ? (
        <div className='border-border/70 border-t pt-4'>
          <button
            type='button'
            onClick={onRequestDelete}
            className='rounded-md border border-destructive/30 px-2 py-1 font-medium text-destructive text-xs hover:bg-destructive/10'
          >
            Delete party
          </button>
        </div>
      ) : null}
    </div>
  )
}

type EventInvitationsSectionProps = {
  selectedHousehold: HouseholdWithGuests
  selectedEventId: string
  events: Event[]
  rsvpManageHref: string
}

function EventInvitationsSection(props: Readonly<EventInvitationsSectionProps>) {
  const { selectedHousehold, selectedEventId, events, rsvpManageHref } = props
  const canEdit = useCanEdit()

  const eventsToShow =
    selectedEventId === 'all' ? events : events.filter((event) => event.id === selectedEventId)

  return (
    <GuestDetailSection
      title='Event Invitations & RSVP'
      contentClassName='space-y-2'
      action={
        <Link
          href={rsvpManageHref}
          className='rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5'
        >
          {canEdit ? 'Manage in Events' : 'View in Events'}
        </Link>
      }
    >
      {eventsToShow.length === 0 ? (
        <p className='text-foreground/55 text-sm'>
          {canEdit ? 'No events yet. Create an event to invite guests.' : 'No events yet.'}
        </p>
      ) : (
        <ul className='space-y-3'>
          {eventsToShow.map((event) => (
            <li key={event.id} className='border-border/50 border-b pb-3 last:border-b-0'>
              <div className='mb-2 flex items-center justify-between gap-2'>
                <p className='font-medium text-foreground text-sm'>{event.name}</p>
                <InvitationSentControl selectedHousehold={selectedHousehold} event={event} />
              </div>
              <ul className='space-y-1.5'>
                {selectedHousehold.guests.map((guest) => {
                  const invitation = guest.invitations.find((inv) => inv.eventId === event.id)

                  return (
                    <li key={guest.id} className='flex items-center justify-between gap-2'>
                      <span className='truncate text-foreground/85 text-sm'>
                        {guest.firstName} {guest.lastName}
                      </span>
                      {invitation && !canEdit ? (
                        <Badge
                          variant='outline'
                          className={getRsvpBadgeClassName(invitation.rsvp ?? 'Not Invited')}
                        >
                          {invitation.rsvp ?? 'Not Invited'}
                        </Badge>
                      ) : invitation ? (
                        <InvitationRsvpSelect
                          householdId={selectedHousehold.id}
                          guestId={guest.id}
                          eventId={event.id}
                          rsvp={invitation.rsvp ?? 'Not Invited'}
                        />
                      ) : (
                        <Badge variant='outline' className={getRsvpBadgeClassName('Not Invited')}>
                          Not Invited
                        </Badge>
                      )}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </GuestDetailSection>
  )
}

type InvitationSentControlProps = {
  selectedHousehold: HouseholdWithGuests
  event: Event
}

/**
 * Lets the couple record that they sent this household's invitation to an
 * event. The app does not send invitations itself, so this is the only thing
 * that puts "Invitation sent" on the communication log.
 */
function InvitationSentControl(props: Readonly<InvitationSentControlProps>) {
  const { selectedHousehold, event } = props
  const canEdit = useCanEdit()
  const utils = api.useUtils()
  const router = useRouter()

  const setHouseholdSent = api.invitation.setHouseholdSent.useMutation({
    onSuccess: () => {
      void utils.communicationLog.getByHouseholdId.invalidate({
        householdId: selectedHousehold.id,
      })
      void utils.dashboard.getForActiveWorkspace.invalidate()
      router.refresh()
    },
    onError: () => {
      toast.error('Failed to update invitation. Please try again.')
    },
  })

  const invitedInvitations = selectedHousehold.guests
    .flatMap((guest) => guest.invitations)
    .filter((invitation) => invitation.eventId === event.id && invitation.rsvp !== 'Not Invited')

  if (invitedInvitations.length === 0) return null

  const sentTimes = invitedInvitations.flatMap((invitation) =>
    invitation.sentAt ? [new Date(invitation.sentAt).getTime()] : []
  )
  const isFullySent = sentTimes.length === invitedInvitations.length
  const isPartlySent = sentTimes.length > 0 && !isFullySent
  const buttonClassName =
    'rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5 disabled:opacity-50'

  const setSent = (sent: boolean) =>
    setHouseholdSent.mutate({ householdId: selectedHousehold.id, eventId: event.id, sent })

  // Three states: nothing sent, everyone invited sent, or some sent (a guest was
  // added or re-invited after the household was marked). Undo stays available
  // whenever anything is recorded.
  let status: string | null = null
  if (isFullySent) {
    // Same format as the timeline entries in this drawer
    status = `Sent ${new Date(Math.min(...sentTimes)).toLocaleDateString()}`
  } else if (isPartlySent) {
    status = `Sent to ${sentTimes.length} of ${invitedInvitations.length}`
  }

  return (
    <div className='flex shrink-0 flex-wrap items-center justify-end gap-2'>
      {status ? <span className='text-foreground/65 text-xs'>{status}</span> : null}
      {!canEdit || isFullySent ? null : (
        <button
          type='button'
          onClick={() => setSent(true)}
          disabled={setHouseholdSent.isPending}
          aria-label={`Mark ${event.name} invitation as sent`}
          className={buttonClassName}
        >
          {isPartlySent ? 'Mark rest sent' : 'Mark sent'}
        </button>
      )}
      {canEdit && sentTimes.length > 0 ? (
        <button
          type='button'
          onClick={() => setSent(false)}
          disabled={setHouseholdSent.isPending}
          aria-label={`Undo ${event.name} invitation sent`}
          className={buttonClassName}
        >
          Undo
        </button>
      ) : null}
    </div>
  )
}

type InvitationRsvpSelectProps = {
  householdId: string
  guestId: number
  eventId: string
  rsvp: string
}

function InvitationRsvpSelect(props: Readonly<InvitationRsvpSelectProps>) {
  const { householdId, guestId, eventId, rsvp } = props
  const utils = api.useUtils()
  const router = useRouter()

  // The guest list is hydrated from a server-fetched prop, so cache
  // invalidation alone will not re-render this control. Track the value
  // locally for instant feedback and refresh the server data on success.
  const [value, setValue] = useState(rsvp)

  useEffect(() => {
    setValue(rsvp)
  }, [rsvp])

  const updateInvitation = api.invitation.update.useMutation({
    onSuccess: () => {
      void utils.dashboard.getForActiveWorkspace.invalidate()
      void utils.event.getAllByUserIdWithStats.invalidate()
      // The log displays the guest's current RSVP status for submitted responses.
      void utils.communicationLog.getByHouseholdId.invalidate({ householdId })
      router.refresh()
    },
    onError: () => {
      setValue(rsvp)
      toast.error('Failed to update RSVP. Please try again.')
    },
  })

  return (
    <Select
      value={value}
      disabled={updateInvitation.isPending}
      onValueChange={(nextValue) => {
        if (nextValue === value) return
        setValue(nextValue)
        updateInvitation.mutate({ guestId, eventId, rsvp: nextValue })
      }}
    >
      <SelectTrigger
        className='h-7 w-36 shrink-0 text-xs'
        onClick={(clickEvent) => clickEvent.stopPropagation()}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent onClick={(clickEvent) => clickEvent.stopPropagation()}>
        {RSVP_STATUS_VALUES.map((status) => (
          <SelectItem key={status} value={status}>
            {status}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

type ContactAddressSectionProps = {
  isEditing: boolean
  canEdit: boolean
  onToggleEdit: () => void
  drawerDraft: DrawerDraft
  updateDraft: DraftUpdater
  primaryContactEmail: string | null | undefined
  primaryContactPhone: string | null | undefined
  selectedHousehold: HouseholdWithGuests
}

function ContactAddressSection(props: Readonly<ContactAddressSectionProps>) {
  const {
    isEditing,
    canEdit,
    onToggleEdit,
    drawerDraft,
    updateDraft,
    primaryContactEmail,
    primaryContactPhone,
    selectedHousehold,
  } = props

  const addressFields = [
    selectedHousehold.address1,
    selectedHousehold.address2,
    selectedHousehold.city,
    selectedHousehold.state,
    selectedHousehold.zipCode,
    selectedHousehold.country,
  ]

  if (isEditing) {
    return (
      <GuestDetailSection
        title='Contact & Address'
        contentClassName='space-y-3'
        action={
          <button
            type='button'
            onClick={onToggleEdit}
            className='rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5'
          >
            Done
          </button>
        }
      >
        <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Email
            </span>
            <input
              name='email'
              type='email'
              autoComplete='email'
              value={drawerDraft.email}
              onChange={(event) => updateDraft('email', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          {/* biome-ignore lint/a11y/noLabelWithoutControl: PhoneInput renders a nested input element */}
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Phone
            </span>
            <PhoneInput
              name='phone'
              value={drawerDraft.phone || undefined}
              onChange={(nextValue) => updateDraft('phone', nextValue ?? '')}
              className='w-full'
            />
          </label>
          <label className='space-y-1 sm:col-span-2'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Address 1
            </span>
            <input
              name='address1'
              type='text'
              autoComplete='address-line1'
              value={drawerDraft.address1}
              onChange={(event) => updateDraft('address1', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          <label className='space-y-1 sm:col-span-2'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Address 2
            </span>
            <input
              name='address2'
              type='text'
              autoComplete='address-line2'
              value={drawerDraft.address2}
              onChange={(event) => updateDraft('address2', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              City
            </span>
            <input
              name='city'
              type='text'
              autoComplete='address-level2'
              value={drawerDraft.city}
              onChange={(event) => updateDraft('city', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              State
            </span>
            <input
              name='state'
              type='text'
              autoComplete='address-level1'
              value={drawerDraft.state}
              onChange={(event) => updateDraft('state', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Zip code
            </span>
            <input
              name='zipCode'
              type='text'
              autoComplete='postal-code'
              value={drawerDraft.zipCode}
              onChange={(event) => updateDraft('zipCode', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
          <label className='space-y-1'>
            <span className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
              Country
            </span>
            <input
              name='country'
              type='text'
              autoComplete='country-name'
              value={drawerDraft.country}
              onChange={(event) => updateDraft('country', event.target.value)}
              className='h-9 w-full rounded-md border border-border/70 bg-background px-2.5 text-sm'
            />
          </label>
        </div>
      </GuestDetailSection>
    )
  }

  return (
    <GuestDetailSection
      title='Contact & Address'
      contentClassName='space-y-3'
      action={
        canEdit ? (
          <button
            type='button'
            onClick={onToggleEdit}
            className='rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5'
            aria-label='Edit Contact & Address'
          >
            Edit
          </button>
        ) : undefined
      }
    >
      <dl className='grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2'>
        <div>
          <dt className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
            Email
          </dt>
          <dd className='text-foreground/85'>{primaryContactEmail ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
            Phone
          </dt>
          <dd className='text-foreground/85'>{primaryContactPhone ?? 'Not provided'}</dd>
        </div>
        <div className='sm:col-span-2'>
          <dt className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-widest'>
            Address
          </dt>
          <dd className='text-foreground/85'>
            {addressFields.filter((value): value is string => Boolean(value)).join(', ') ||
              'Not provided'}
          </dd>
        </div>
      </dl>
    </GuestDetailSection>
  )
}

type NotesSectionProps = {
  isEditing: boolean
  canEdit: boolean
  onToggleEdit: () => void
  notes: string | null | undefined
  draftNotes: string
  updateDraft: DraftUpdater
}

type AttendanceLikelihoodSectionProps = {
  canEdit: boolean
  value: number | null
  onChange: (value: number | null) => void
}

function AttendanceLikelihoodSection(props: Readonly<AttendanceLikelihoodSectionProps>) {
  const { canEdit, value, onChange } = props
  const isUnset = value == null
  const currentValue = value ?? 3

  // A slider parked in the middle would read as "maybe" to someone who can't move it.
  if (isUnset && !canEdit) {
    return (
      <GuestDetailSection title='Attendance Likelihood'>
        <p className='text-muted-foreground text-sm'>Not set</p>
      </GuestDetailSection>
    )
  }

  return (
    <GuestDetailSection title='Attendance Likelihood'>
      <div className='space-y-3'>
        <Slider
          min={1}
          max={5}
          step={1}
          value={[currentValue]}
          disabled={!canEdit}
          onValueChange={([val]) => onChange(val ?? null)}
        />
        <div className='flex justify-between'>
          {LIKELIHOOD_LABELS.map((label, i) => (
            <span
              key={label}
              className={`font-mono text-[0.56rem] uppercase tracking-wider ${
                !isUnset && currentValue === i + 1
                  ? 'font-semibold text-primary'
                  : 'text-foreground/45'
              }`}
            >
              {label}
            </span>
          ))}
        </div>
        {isUnset && (
          <p className='font-mono text-[0.55rem] text-foreground/45 uppercase tracking-wider'>
            Drag slider to set likelihood
          </p>
        )}
      </div>
    </GuestDetailSection>
  )
}

function NotesSection(props: Readonly<NotesSectionProps>) {
  const { isEditing, canEdit, onToggleEdit, notes, draftNotes, updateDraft } = props

  return (
    <GuestDetailSection
      title='Notes'
      action={
        canEdit ? (
          <button
            type='button'
            onClick={onToggleEdit}
            className='rounded-md border border-border/70 px-2 py-1 font-medium text-primary text-xs hover:bg-primary/5'
            aria-label='Edit Notes'
          >
            {isEditing ? 'Done' : 'Edit'}
          </button>
        ) : undefined
      }
    >
      {isEditing ? (
        <textarea
          name='notes'
          value={draftNotes}
          onChange={(event) => updateDraft('notes', event.target.value)}
          placeholder='No notes yet'
          className='min-h-[90px] w-full rounded-md border border-border/70 bg-background p-2.5 text-sm leading-relaxed'
        />
      ) : (
        <p className='wrap-anywhere whitespace-pre-line text-foreground/85 leading-relaxed'>
          {notes ?? 'No notes yet'}
        </p>
      )}
    </GuestDetailSection>
  )
}

const LOG_ENTRY_STYLES: Record<CommunicationLogEntry['type'], string> = {
  INVITATION_SENT: 'bg-success',
  RSVP_RECEIVED: 'bg-primary',
  THANK_YOU_SENT: 'bg-amber-500',
  NOTE: 'bg-foreground/40',
}

function getLogEntryKey(entry: CommunicationLogEntry): string {
  if (entry.type === 'NOTE') return entry.id
  return `${entry.type}-${entry.message}-${entry.date.toISOString()}`
}

type CommunicationLogSectionProps = {
  entries: CommunicationLogEntry[]
  onAddNote?: (message: string) => void
  onDeleteNote?: (noteId: string) => void
}

function CommunicationLogSection(props: Readonly<CommunicationLogSectionProps>) {
  const { entries, onAddNote, onDeleteNote } = props
  const canEdit = useCanEdit()
  const [noteText, setNoteText] = useState('')

  const handleSubmitNote = () => {
    const trimmed = noteText.trim()
    if (!trimmed || !onAddNote) return
    onAddNote(trimmed)
    setNoteText('')
  }

  return (
    <GuestDetailSection title='Communication Log' contentClassName='space-y-2'>
      {entries.length === 0 ? (
        <p className='text-foreground/55'>No communication activity yet.</p>
      ) : (
        <ul className='space-y-2'>
          {entries.map((entry) => (
            <li
              key={getLogEntryKey(entry)}
              className='flex gap-2 border-border/50 border-b py-2 last:border-b-0'
            >
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${LOG_ENTRY_STYLES[entry.type]}`}
              />
              <div className='min-w-0 flex-1'>
                <p className='text-sm'>{entry.message}</p>
                <div className='flex items-center gap-2'>
                  <p className='font-mono text-[0.55rem] text-foreground/55 uppercase tracking-wider'>
                    {entry.date.toLocaleDateString()}
                  </p>
                  {entry.type === 'NOTE' && (
                    <span className='font-mono text-[0.55rem] text-foreground/40 uppercase tracking-wider'>
                      {entry.actorType === 'etta' ? 'Etta' : canEdit ? 'You' : 'Planning team'}
                    </span>
                  )}
                  {entry.type === 'NOTE' && onDeleteNote && (
                    <button
                      type='button'
                      onClick={() => onDeleteNote(entry.id)}
                      className='rounded-md px-1.5 py-0.5 font-medium text-destructive/70 text-xs hover:bg-destructive/10 hover:text-destructive'
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {onAddNote && (
        <div className='flex gap-2 pt-1'>
          <input
            type='text'
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmitNote()
            }}
            placeholder='Add a note...'
            className='h-8 min-w-0 flex-1 rounded-md border border-border/70 bg-background px-2.5 text-sm'
          />
          <button
            type='button'
            onClick={handleSubmitNote}
            disabled={!noteText.trim()}
            className='h-8 rounded-md bg-primary/10 px-3 font-medium text-primary text-xs hover:bg-primary/20 disabled:opacity-40 disabled:hover:bg-primary/10'
          >
            Add
          </button>
        </div>
      )}
    </GuestDetailSection>
  )
}
