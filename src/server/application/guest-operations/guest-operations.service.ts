/**
 * Guest Operations Application Service
 *
 * Focused guest actions for assistants (Etta and MCP), where a caller changes one
 * thing without resending the whole household. Every lookup is scoped by weddingId
 * inside the query, and each write is a single transaction.
 */

import { RSVP_STATUS } from '~/lib/constants/rsvp'
import {
  type EventRow,
  type GuestOperationsRepository,
  type GuestRow,
  isUniqueViolation,
} from '~/server/application/guest-operations/guest-operations.repository'
import type {
  AddGuestInput,
  AddHouseholdInput,
  GuestSearchFilters,
  GuestSearchResult,
  GuestSummary,
  HouseholdDetails,
  MarkSentInput,
  MarkSentResult,
  NewGuestInput,
  RsvpChange,
  RsvpUpdate,
  SetRsvpsResult,
  UpdateGuestInput,
  UpdateHouseholdInput,
} from '~/server/application/guest-operations/guest-operations.types'
import type { HouseholdManagementService } from '~/server/application/household-management/household-management.service'
import type { AuthzContext } from '~/server/authz/authorization.types'
import { requirePermission } from '~/server/authz/permission-checker'
import { ConflictError, NotFoundError, ValidationError } from '~/server/shared/domain-error'

const fullName = (guest: { firstName: string; lastName?: string | null }): string =>
  [guest.firstName, guest.lastName].filter(Boolean).join(' ').trim()

const normalizeName = (name: string): string => name.toLowerCase().replace(/\s+/g, ' ').trim()

const toDateString = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null

const toGuestSummary = (guest: GuestRow): GuestSummary => ({
  guestId: guest.id,
  householdId: guest.householdId,
  name: fullName(guest),
  email: guest.email,
  phone: guest.phone,
  ageGroup: guest.ageGroup,
  isPrimaryContact: guest.isPrimaryContact,
  isTagAlong: guest.isTagAlong,
  tags: guest.guestTagAssignments.map(({ guestTag }) => guestTag.name),
  rsvps: guest.invitations
    // Tag-along rows survive when an event stops allowing them, but no longer count.
    .filter(({ event }) => !guest.isTagAlong || event.allowTagAlongs)
    .map((invitation) => ({
      eventId: invitation.eventId,
      eventName: invitation.event.name,
      status: invitation.rsvp,
      invitationSentOn: toDateString(invitation.sentAt),
    })),
})

const isReply = (status: string): boolean =>
  status === RSVP_STATUS.ATTENDING || status === RSVP_STATUS.DECLINED

const withEmailConflict = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError('Another guest in this wedding already uses that email address')
    }
    throw error
  }
}

export class GuestOperationsService {
  constructor(
    private repository: GuestOperationsRepository,
    private householdManagement: Pick<HouseholdManagementService, 'createHouseholdWithGuests'>
  ) {}

  async searchGuests(
    ctx: AuthzContext,
    weddingId: string,
    filters: GuestSearchFilters
  ): Promise<GuestSearchResult> {
    requirePermission(ctx, { guest: ['read'], rsvp: ['read_responses'] })

    const [event] = filters.eventId
      ? await this.requireEvents(this.repository, weddingId, [filters.eventId])
      : []
    const includeTagAlongs = !event || event.allowTagAlongs
    const [{ total, guests }, tags] = await Promise.all([
      this.repository.searchGuests(weddingId, filters, includeTagAlongs),
      this.repository.findTags(weddingId),
    ])

    return {
      total,
      guests: guests.map(toGuestSummary),
      availableTags: tags.map(({ name }) => name),
    }
  }

  async getHousehold(
    ctx: AuthzContext,
    weddingId: string,
    householdId: string
  ): Promise<HouseholdDetails> {
    requirePermission(ctx, { guest: ['read'], rsvp: ['read_responses'] })
    return this.loadHousehold(this.repository, weddingId, householdId)
  }

  async addHousehold(
    ctx: AuthzContext,
    weddingId: string,
    input: AddHouseholdInput
  ): Promise<HouseholdDetails> {
    requirePermission(ctx, { guest: ['create'] })
    const { guests, inviteToEventIds, allowDuplicate, ...household } = input

    const primaryIndex = guests.findIndex((guest) => !guest.isTagAlong)
    if (primaryIndex === -1) {
      throw new ValidationError('A household needs at least one guest who is not a tag-along')
    }
    if (!allowDuplicate) await this.assertNoDuplicates(this.repository, weddingId, guests)

    const events = await this.loadEventsForInvites(this.repository, weddingId, inviteToEventIds)
    const tagIds = await this.resolveTagIds(
      this.repository,
      weddingId,
      guests.flatMap((guest) => guest.tags ?? [])
    )

    const created = await withEmailConflict(
      this.householdManagement.createHouseholdWithGuests(ctx, weddingId, {
        ...household,
        guestParty: guests.map((guest, index) => ({
          firstName: guest.firstName,
          lastName: guest.lastName ?? '',
          email: guest.email ?? null,
          phone: guest.phone ?? null,
          ageGroup: guest.ageGroup ?? 'ADULT',
          isTagAlong: guest.isTagAlong ?? false,
          isPrimaryContact: index === primaryIndex,
          tagIds: this.pickTagIds(tagIds, guest.tags),
          invites: this.buildInvites(events, inviteToEventIds, guest.isTagAlong ?? false),
        })),
      })
    )

    return this.loadHousehold(this.repository, weddingId, created.household.id)
  }

  async addGuestToHousehold(
    ctx: AuthzContext,
    weddingId: string,
    input: AddGuestInput
  ): Promise<GuestSummary> {
    requirePermission(ctx, { guest: ['create'] })
    const { householdId, guest, inviteToEventIds, allowDuplicate } = input

    return withEmailConflict(
      this.repository.transaction(async (tx) => {
        await this.requireHousehold(tx, weddingId, householdId)
        if (!allowDuplicate) await this.assertNoDuplicates(tx, weddingId, [guest])

        const events = await this.loadEventsForInvites(tx, weddingId, inviteToEventIds)
        const tagIds = await this.resolveTagIds(tx, weddingId, guest.tags ?? [])
        const isTagAlong = guest.isTagAlong ?? false

        const created = await tx.createGuest(
          weddingId,
          {
            householdId,
            firstName: guest.firstName,
            lastName: guest.lastName ?? '',
            email: guest.email ?? null,
            phone: guest.phone ?? null,
            ageGroup: guest.ageGroup ?? 'ADULT',
            isTagAlong,
          },
          this.buildInvites(events, inviteToEventIds, isTagAlong),
          this.pickTagIds(tagIds, guest.tags)
        )
        return toGuestSummary(created)
      })
    )
  }

  /** Changes only the fields given. Tags are added and removed, never replaced as a set. */
  async updateGuest(
    ctx: AuthzContext,
    weddingId: string,
    input: UpdateGuestInput
  ): Promise<GuestSummary> {
    requirePermission(ctx, { guest: ['update'] })
    const { guestId, addTags = [], removeTags = [], createMissingTags, ...fields } = input

    return withEmailConflict(
      this.repository.transaction(async (tx) => {
        await this.requireGuests(tx, weddingId, [guestId])

        const toAdd = await this.resolveTagIds(tx, weddingId, addTags, createMissingTags)
        const toRemove = await this.resolveTagIds(tx, weddingId, removeTags)

        const updated = await tx.updateGuest(weddingId, guestId, fields, {
          add: [...toAdd.values()],
          remove: [...toRemove.values()],
        })
        return toGuestSummary(updated)
      })
    )
  }

  /** Changes only the fields given; null clears a field. */
  async updateHousehold(
    ctx: AuthzContext,
    weddingId: string,
    { householdId, ...fields }: UpdateHouseholdInput
  ): Promise<HouseholdDetails> {
    requirePermission(ctx, { guest: ['update'] })

    return this.repository.transaction(async (tx) => {
      await this.requireHousehold(tx, weddingId, householdId)
      await tx.updateHousehold(weddingId, householdId, fields)
      return this.loadHousehold(tx, weddingId, householdId)
    })
  }

  /**
   * Set RSVP statuses, creating any missing invitation rows.
   *
   * A guest who has already replied keeps their reply unless overwriteReplies is set.
   * The previous status is part of each update's filter, so a reply that arrives while
   * this runs is never lost.
   */
  async setRsvps(
    ctx: AuthzContext,
    weddingId: string,
    updates: RsvpUpdate[],
    overwriteReplies = false
  ): Promise<SetRsvpsResult> {
    requirePermission(ctx, { rsvp: ['edit_response'], guest_invitation: ['create'] })

    const pairs = updates.flatMap(({ eventId, status, guestIds }) =>
      [...new Set(guestIds)].map((guestId) => ({ eventId, status, guestId }))
    )
    const keyOf = (pair: { guestId: number; eventId: string }) => `${pair.guestId}:${pair.eventId}`
    if (new Set(pairs.map(keyOf)).size !== pairs.length) {
      throw new ValidationError('The same guest and event appear in more than one update')
    }

    return this.repository.transaction(async (tx) => {
      const eventIds = [...new Set(pairs.map(({ eventId }) => eventId))]
      const guestIds = [...new Set(pairs.map(({ guestId }) => guestId))]
      const [events, guests, invitations] = await Promise.all([
        this.requireEvents(tx, weddingId, eventIds),
        this.requireGuests(tx, weddingId, guestIds),
        tx.findInvitations(weddingId, eventIds, guestIds),
      ])
      const eventById = new Map(events.map((event) => [event.id, event]))
      const guestById = new Map(guests.map((guest) => [guest.id, guest]))
      const currentByKey = new Map(invitations.map((row) => [keyOf(row), row.rsvp]))

      const changed: RsvpChange[] = []
      const keptReplies: SetRsvpsResult['keptReplies'] = []
      let unchangedCount = 0

      const keep = (guestId: number, eventId: string, currentStatus: string) => {
        const guest = guestById.get(guestId)
        keptReplies.push({ guestId, eventId, currentStatus, name: guest ? fullName(guest) : '' })
      }

      for (const { guestId, eventId, status } of pairs) {
        const guest = guestById.get(guestId)
        const event = eventById.get(eventId)
        if (guest?.isTagAlong && !event?.allowTagAlongs && status !== RSVP_STATUS.NOT_INVITED) {
          throw new ValidationError(
            `${event?.name} does not allow tag-alongs, so ${fullName(guest)} cannot be invited`
          )
        }

        const from = currentByKey.get(keyOf({ guestId, eventId })) ?? null
        if (from === status) unchangedCount++
        else if (from && isReply(from) && !overwriteReplies) keep(guestId, eventId, from)
        else changed.push({ guestId, eventId, from, to: status })
      }

      await tx.createInvitations(
        weddingId,
        changed
          .filter(({ from }) => from === null)
          .map(({ guestId, eventId, to }) => ({ guestId, eventId, rsvp: to }))
      )

      type Group = { eventId: string; from: string; to: RsvpChange['to']; guestIds: number[] }
      const groups = new Map<string, Group>()
      for (const { guestId, eventId, from, to } of changed) {
        if (from === null) continue
        const key = `${eventId}|${from}|${to}`
        const group = groups.get(key) ?? { eventId, from, to, guestIds: [] }
        group.guestIds.push(guestId)
        groups.set(key, group)
      }
      for (const group of groups.values()) {
        // One reply replacing another is no longer what the guest submitted, so the
        // household timeline must stop reporting it as their own answer.
        const clearSubmission = isReply(group.from) && isReply(group.to)
        const count = await tx.changeRsvps(weddingId, { ...group, clearSubmission })
        if (count !== group.guestIds.length) {
          throw new ConflictError(
            'A guest replied while this was being saved. Nothing changed; look again'
          )
        }
      }

      return { changed, unchangedCount, keptReplies }
    })
  }

  /** Records that invitations were sent. Sends nothing, and never replaces an existing date. */
  async markInvitationsSent(
    ctx: AuthzContext,
    weddingId: string,
    { eventId, householdIds, allInvited, sentOn }: MarkSentInput
  ): Promise<MarkSentResult> {
    requirePermission(ctx, { rsvp: ['edit_response'] })
    if (Boolean(householdIds?.length) === Boolean(allInvited)) {
      throw new ValidationError('Give either householdIds or allInvited, not both')
    }

    return this.repository.transaction(async (tx) => {
      await this.requireEvents(tx, weddingId, [eventId])
      const requested = [...new Set(householdIds ?? [])]
      if (requested.length > 0) {
        const count = await tx.countHouseholds(weddingId, requested)
        if (count !== requested.length)
          throw new NotFoundError('A household was not found in this wedding')
      }

      const invited = await tx.findInvited(
        weddingId,
        eventId,
        requested.length > 0 ? requested : undefined
      )
      const unsent = invited.filter(({ sentAt }) => sentAt === null)
      // Midday keeps the calendar date the same in nearly every time zone.
      const sentAt = sentOn ? new Date(`${sentOn}T12:00:00Z`) : new Date()
      const count = await tx.markSent(
        weddingId,
        unsent.map(({ id }) => id),
        sentAt
      )

      const recorded = new Set(unsent.map(({ guest }) => guest.householdId))
      const invitedHouseholds = new Set(invited.map(({ guest }) => guest.householdId))
      return {
        recordedGuestCount: count,
        householdsRecorded: recorded.size,
        skippedHouseholds: requested
          .filter((householdId) => !recorded.has(householdId))
          .map((householdId) => ({
            householdId,
            reason: invitedHouseholds.has(householdId)
              ? ('already recorded' as const)
              : ('nobody invited' as const),
          })),
      }
    })
  }

  // ─── Scoped lookups ─────────────────────────────────────────────────────────

  private async loadHousehold(
    repository: GuestOperationsRepository,
    weddingId: string,
    householdId: string
  ): Promise<HouseholdDetails> {
    const household = await repository.findHousehold(weddingId, householdId)
    if (!household) throw new NotFoundError('Household not found in this wedding')
    const { id, notes, guests, ...address } = household
    return { householdId: id, address, notes, guests: guests.map(toGuestSummary) }
  }

  private async requireHousehold(
    repository: GuestOperationsRepository,
    weddingId: string,
    householdId: string
  ): Promise<void> {
    if ((await repository.countHouseholds(weddingId, [householdId])) === 0) {
      throw new NotFoundError('Household not found in this wedding')
    }
  }

  private async requireGuests(
    repository: GuestOperationsRepository,
    weddingId: string,
    guestIds: number[]
  ) {
    const guests = await repository.findGuestNames(weddingId, guestIds)
    const found = new Set(guests.map(({ id }) => id))
    const missing = guestIds.filter((id) => !found.has(id))
    if (missing.length > 0) {
      throw new NotFoundError(`Guests not found in this wedding: ${missing.join(', ')}`)
    }
    return guests
  }

  private async requireEvents(
    repository: GuestOperationsRepository,
    weddingId: string,
    eventIds: string[]
  ): Promise<EventRow[]> {
    const events = await repository.findEvents(weddingId, eventIds)
    if (events.length !== new Set(eventIds).size) {
      throw new NotFoundError(
        'An event was not found in this wedding. Use list_events for valid IDs'
      )
    }
    return events
  }

  // ─── Creating guests ────────────────────────────────────────────────────────

  private async loadEventsForInvites(
    repository: GuestOperationsRepository,
    weddingId: string,
    inviteToEventIds: string[]
  ): Promise<EventRow[]> {
    await this.requireEvents(repository, weddingId, inviteToEventIds)
    return repository.findEvents(weddingId)
  }

  /** One row per event the guest can attend, so later RSVP changes always have a row. */
  private buildInvites(
    events: EventRow[],
    inviteToEventIds: string[],
    isTagAlong: boolean
  ): Record<string, string> {
    const invited = new Set(inviteToEventIds)
    const refused = events.find((e) => isTagAlong && !e.allowTagAlongs && invited.has(e.id))
    if (refused) throw new ValidationError(`${refused.name} does not allow tag-alongs`)

    return Object.fromEntries(
      events
        .filter((event) => !isTagAlong || event.allowTagAlongs)
        .map(({ id }) => [id, invited.has(id) ? RSVP_STATUS.INVITED : RSVP_STATUS.NOT_INVITED])
    )
  }

  private async assertNoDuplicates(
    repository: GuestOperationsRepository,
    weddingId: string,
    guests: NewGuestInput[]
  ): Promise<void> {
    const existing = await repository.findGuestNames(weddingId)
    const names = new Set(guests.map((guest) => normalizeName(fullName(guest))))
    const matches = existing.filter((guest) => names.has(normalizeName(fullName(guest))))
    if (matches.length > 0) {
      const list = matches
        .slice(0, 5)
        .map((g) => `${fullName(g)} (guest ${g.id}, household ${g.householdId})`)
      throw new ConflictError(
        `Already on the guest list: ${list.join('; ')}. Set allowDuplicate only if this is a different person`
      )
    }
  }

  // ─── Tags ───────────────────────────────────────────────────────────────────

  /** Maps lowercased tag names to IDs within the wedding. */
  private async resolveTagIds(
    repository: GuestOperationsRepository,
    weddingId: string,
    names: string[],
    createMissing = false
  ): Promise<Map<string, string>> {
    const wanted = new Map(names.map((name) => [normalizeName(name), name.trim()]))
    if (wanted.size === 0) return new Map()

    const tags = await repository.findTags(weddingId)
    const idByName = new Map(tags.map((tag) => [normalizeName(tag.name), tag.id]))
    const missing = [...wanted].filter(([key]) => !idByName.has(key)).map(([, name]) => name)

    if (missing.length > 0 && !createMissing) {
      const available = tags.map(({ name }) => name).join(', ') || 'none yet'
      throw new ValidationError(`Unknown tags: ${missing.join(', ')}. Existing tags: ${available}`)
    }
    for (const name of missing) {
      const tag = await repository.createTag(weddingId, name)
      idByName.set(normalizeName(name), tag.id)
    }

    return new Map(
      [...wanted.keys()].flatMap((key) => {
        const id = idByName.get(key)
        return id ? [[key, id] as const] : []
      })
    )
  }

  private pickTagIds(idByName: Map<string, string>, names: string[] = []): string[] {
    const ids = names.flatMap((name) => idByName.get(normalizeName(name)) ?? [])
    return [...new Set(ids)]
  }
}
