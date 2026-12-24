/**
 * Guest Operations Application Service
 *
 * Focused guest actions for assistants (Etta and MCP), where a caller changes one
 * thing without resending the whole household. Every lookup is scoped by weddingId
 * inside the query, and each write is a single transaction.
 */

// biome-ignore lint/style/noRestrictedImports: Application services use PrismaClient for cross-domain transactions
import { Prisma, type PrismaClient } from '@prisma/client'
import { TRPCError } from '@trpc/server'

import { RSVP_STATUS } from '~/lib/constants/rsvp'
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

type Tx = Prisma.TransactionClient
type EventRow = { id: string; name: string; allowTagAlongs: boolean }

const guestSelect = {
  id: true,
  householdId: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  ageGroup: true,
  isPrimaryContact: true,
  isTagAlong: true,
  guestTagAssignments: { select: { guestTag: { select: { name: true } } } },
  invitations: {
    select: {
      eventId: true,
      rsvp: true,
      sentAt: true,
      event: { select: { name: true, allowTagAlongs: true } },
    },
    orderBy: { event: { createdAt: 'asc' } },
  },
} satisfies Prisma.GuestSelect

type GuestRow = Prisma.GuestGetPayload<{ select: typeof guestSelect }>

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

const badRequest = (message: string): TRPCError => new TRPCError({ code: 'BAD_REQUEST', message })
const notFound = (message: string): TRPCError => new TRPCError({ code: 'NOT_FOUND', message })
const conflict = (message: string): TRPCError => new TRPCError({ code: 'CONFLICT', message })

const withEmailConflict = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Another guest in this wedding already uses that email address')
    }
    throw error
  }
}

export class GuestOperationsService {
  constructor(
    private db: PrismaClient,
    private householdManagement: Pick<HouseholdManagementService, 'createHouseholdWithGuests'>
  ) {}

  async searchGuests(
    ctx: AuthzContext,
    weddingId: string,
    filters: GuestSearchFilters
  ): Promise<GuestSearchResult> {
    requirePermission(ctx, { guest: ['read'], rsvp: ['read_responses'] })

    const and: Prisma.GuestWhereInput[] = (filters.query ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => ({
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
        ],
      }))

    if (filters.eventId) {
      const [event] = await this.requireEvents(this.db, weddingId, [filters.eventId])
      if (!event?.allowTagAlongs) and.push({ isTagAlong: false })
      and.push({
        invitations: {
          some: {
            eventId: filters.eventId,
            rsvp: filters.rsvp,
            ...(filters.invitationSent === undefined
              ? {}
              : { sentAt: filters.invitationSent ? { not: null } : null }),
          },
        },
      })
    }
    if (filters.tag) {
      and.push({
        guestTagAssignments: {
          some: { guestTag: { name: { equals: filters.tag, mode: 'insensitive' } } },
        },
      })
    }
    if (filters.missing === 'address') {
      and.push({ household: { OR: [{ address1: null }, { address1: '' }] } })
    } else if (filters.missing) {
      and.push({ OR: [{ [filters.missing]: null }, { [filters.missing]: '' }] })
    }

    const where: Prisma.GuestWhereInput = { weddingId, ageGroup: filters.ageGroup, AND: and }
    const [total, guests, tags] = await Promise.all([
      this.db.guest.count({ where }),
      this.db.guest.findMany({
        where,
        select: guestSelect,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        take: filters.limit,
        skip: filters.offset,
      }),
      this.db.guestTag.findMany({
        where: { weddingId },
        select: { name: true },
        orderBy: { name: 'asc' },
      }),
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
    return this.loadHousehold(this.db, weddingId, householdId)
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
      throw badRequest('A household needs at least one guest who is not a tag-along')
    }
    if (!allowDuplicate) await this.assertNoDuplicates(this.db, weddingId, guests)

    const events = await this.loadEventsForInvites(this.db, weddingId, inviteToEventIds)
    const tagIds = await this.resolveTagIds(
      this.db,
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

    return this.loadHousehold(this.db, weddingId, created.household.id)
  }

  async addGuestToHousehold(
    ctx: AuthzContext,
    weddingId: string,
    input: AddGuestInput
  ): Promise<GuestSummary> {
    requirePermission(ctx, { guest: ['create'] })
    const { householdId, guest, inviteToEventIds, allowDuplicate } = input

    return withEmailConflict(
      this.db.$transaction(async (tx) => {
        await this.requireHousehold(tx, weddingId, householdId)
        if (!allowDuplicate) await this.assertNoDuplicates(tx, weddingId, [guest])

        const events = await this.loadEventsForInvites(tx, weddingId, inviteToEventIds)
        const tagIds = await this.resolveTagIds(tx, weddingId, guest.tags ?? [])
        const isTagAlong = guest.isTagAlong ?? false
        const invites = this.buildInvites(events, inviteToEventIds, isTagAlong)

        const created = await tx.guest.create({
          data: {
            weddingId,
            householdId,
            firstName: guest.firstName,
            lastName: guest.lastName ?? '',
            email: guest.email ?? null,
            phone: guest.phone ?? null,
            ageGroup: guest.ageGroup ?? 'ADULT',
            isTagAlong,
            isPrimaryContact: false,
            invitations: {
              create: Object.entries(invites).map(([eventId, rsvp]) => ({
                eventId,
                rsvp,
                weddingId,
              })),
            },
            guestTagAssignments: {
              create: this.pickTagIds(tagIds, guest.tags).map((guestTagId) => ({ guestTagId })),
            },
          },
          select: guestSelect,
        })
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
      this.db.$transaction(async (tx) => {
        await this.requireGuests(tx, weddingId, [guestId])

        const toAdd = await this.resolveTagIds(tx, weddingId, addTags, createMissingTags)
        const toRemove = await this.resolveTagIds(tx, weddingId, removeTags)

        await tx.guest.update({ where: { id: guestId }, data: fields })
        await tx.guestTagAssignment.deleteMany({
          where: { guestId, guestTagId: { in: [...toRemove.values()] } },
        })
        await tx.guestTagAssignment.createMany({
          data: [...toAdd.values()].map((guestTagId) => ({ guestId, guestTagId })),
          skipDuplicates: true,
        })

        const updated = await tx.guest.findUniqueOrThrow({
          where: { id: guestId },
          select: guestSelect,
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

    return this.db.$transaction(async (tx) => {
      await this.requireHousehold(tx, weddingId, householdId)
      await tx.household.update({ where: { id: householdId }, data: fields })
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
      throw badRequest('The same guest and event appear in more than one update')
    }

    return this.db.$transaction(async (tx) => {
      const eventIds = [...new Set(pairs.map(({ eventId }) => eventId))]
      const guestIds = [...new Set(pairs.map(({ guestId }) => guestId))]
      const [events, guests, invitations] = await Promise.all([
        this.requireEvents(tx, weddingId, eventIds),
        this.requireGuests(tx, weddingId, guestIds),
        tx.invitation.findMany({
          where: { weddingId, eventId: { in: eventIds }, guestId: { in: guestIds } },
          select: { guestId: true, eventId: true, rsvp: true },
        }),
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
          throw badRequest(
            `${event?.name} does not allow tag-alongs, so ${fullName(guest)} cannot be invited`
          )
        }

        const from = currentByKey.get(keyOf({ guestId, eventId })) ?? null
        if (from === status) unchangedCount++
        else if (from && isReply(from) && !overwriteReplies) keep(guestId, eventId, from)
        else changed.push({ guestId, eventId, from, to: status })
      }

      const missing = changed.filter(({ from }) => from === null)
      if (missing.length > 0) {
        await tx.invitation.createMany({
          data: missing.map(({ guestId, eventId, to }) => ({
            guestId,
            eventId,
            rsvp: to,
            weddingId,
          })),
        })
      }

      const groups = new Map<string, { change: RsvpChange; guestIds: number[] }>()
      for (const change of changed) {
        if (change.from === null) continue
        const key = `${change.eventId}|${change.from}|${change.to}`
        const group = groups.get(key) ?? { change, guestIds: [] }
        group.guestIds.push(change.guestId)
        groups.set(key, group)
      }
      for (const { change, guestIds: ids } of groups.values()) {
        const { eventId, from, to } = change
        // One reply replacing another is no longer what the guest submitted, so the
        // household timeline must stop reporting it as their own answer.
        const replacesReply = from !== null && isReply(from) && isReply(to)
        const { count } = await tx.invitation.updateMany({
          where: { weddingId, eventId, guestId: { in: ids }, rsvp: from ?? undefined },
          data: { rsvp: to, ...(replacesReply ? { submittedAt: null, submittedBy: null } : {}) },
        })
        if (count !== ids.length) {
          throw conflict('A guest replied while this was being saved. Nothing changed; look again')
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
      throw badRequest('Give either householdIds or allInvited, not both')
    }

    return this.db.$transaction(async (tx) => {
      await this.requireEvents(tx, weddingId, [eventId])
      const requested = [...new Set(householdIds ?? [])]
      if (requested.length > 0) {
        const count = await tx.household.count({ where: { weddingId, id: { in: requested } } })
        if (count !== requested.length) throw notFound('A household was not found in this wedding')
      }

      const invited = await tx.invitation.findMany({
        where: {
          weddingId,
          eventId,
          rsvp: { not: RSVP_STATUS.NOT_INVITED },
          ...(requested.length > 0 ? { guest: { householdId: { in: requested } } } : {}),
        },
        select: { id: true, sentAt: true, guest: { select: { householdId: true } } },
      })
      const unsent = invited.filter(({ sentAt }) => sentAt === null)
      // Midday keeps the calendar date the same in nearly every time zone.
      const sentAt = sentOn ? new Date(`${sentOn}T12:00:00Z`) : new Date()
      const { count } = await tx.invitation.updateMany({
        where: { id: { in: unsent.map(({ id }) => id) }, sentAt: null },
        data: { sentAt },
      })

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
    db: Tx,
    weddingId: string,
    householdId: string
  ): Promise<HouseholdDetails> {
    const household = await db.household.findFirst({
      where: { id: householdId, weddingId },
      select: {
        id: true,
        address1: true,
        address2: true,
        city: true,
        state: true,
        zipCode: true,
        country: true,
        notes: true,
        guests: { select: guestSelect, orderBy: [{ isPrimaryContact: 'desc' }, { id: 'asc' }] },
      },
    })
    if (!household) throw notFound('Household not found in this wedding')
    const { id, notes, guests, ...address } = household
    return { householdId: id, address, notes, guests: guests.map(toGuestSummary) }
  }

  private async requireHousehold(db: Tx, weddingId: string, householdId: string): Promise<void> {
    const household = await db.household.findFirst({
      where: { id: householdId, weddingId },
      select: { id: true },
    })
    if (!household) throw notFound('Household not found in this wedding')
  }

  private async requireGuests(db: Tx, weddingId: string, guestIds: number[]) {
    const guests = await db.guest.findMany({
      where: { weddingId, id: { in: guestIds } },
      select: { id: true, firstName: true, lastName: true, isTagAlong: true },
    })
    const found = new Set(guests.map(({ id }) => id))
    const missing = guestIds.filter((id) => !found.has(id))
    if (missing.length > 0) {
      throw notFound(`Guests not found in this wedding: ${missing.join(', ')}`)
    }
    return guests
  }

  private async requireEvents(db: Tx, weddingId: string, eventIds: string[]): Promise<EventRow[]> {
    const events = await db.event.findMany({
      where: { weddingId, id: { in: eventIds } },
      select: { id: true, name: true, allowTagAlongs: true },
    })
    if (events.length !== new Set(eventIds).size) {
      throw notFound('An event was not found in this wedding. Use list_events for valid IDs')
    }
    return events
  }

  // ─── Creating guests ────────────────────────────────────────────────────────

  private async loadEventsForInvites(
    db: Tx,
    weddingId: string,
    inviteToEventIds: string[]
  ): Promise<EventRow[]> {
    await this.requireEvents(db, weddingId, inviteToEventIds)
    return db.event.findMany({
      where: { weddingId },
      select: { id: true, name: true, allowTagAlongs: true },
    })
  }

  /** One row per event the guest can attend, so later RSVP changes always have a row. */
  private buildInvites(
    events: EventRow[],
    inviteToEventIds: string[],
    isTagAlong: boolean
  ): Record<string, string> {
    const invited = new Set(inviteToEventIds)
    const refused = events.find((e) => isTagAlong && !e.allowTagAlongs && invited.has(e.id))
    if (refused) throw badRequest(`${refused.name} does not allow tag-alongs`)

    return Object.fromEntries(
      events
        .filter((event) => !isTagAlong || event.allowTagAlongs)
        .map(({ id }) => [id, invited.has(id) ? RSVP_STATUS.INVITED : RSVP_STATUS.NOT_INVITED])
    )
  }

  private async assertNoDuplicates(
    db: Tx,
    weddingId: string,
    guests: NewGuestInput[]
  ): Promise<void> {
    const existing = await db.guest.findMany({
      where: { weddingId },
      select: { id: true, firstName: true, lastName: true, householdId: true },
    })
    const names = new Set(guests.map((guest) => normalizeName(fullName(guest))))
    const matches = existing.filter((guest) => names.has(normalizeName(fullName(guest))))
    if (matches.length > 0) {
      const list = matches
        .slice(0, 5)
        .map((g) => `${fullName(g)} (guest ${g.id}, household ${g.householdId})`)
      throw conflict(
        `Already on the guest list: ${list.join('; ')}. Set allowDuplicate only if this is a different person`
      )
    }
  }

  // ─── Tags ───────────────────────────────────────────────────────────────────

  /** Maps lowercased tag names to IDs within the wedding. */
  private async resolveTagIds(
    db: Tx,
    weddingId: string,
    names: string[],
    createMissing = false
  ): Promise<Map<string, string>> {
    const wanted = new Map(names.map((name) => [normalizeName(name), name.trim()]))
    if (wanted.size === 0) return new Map()

    const tags = await db.guestTag.findMany({
      where: { weddingId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    })
    const idByName = new Map(tags.map((tag) => [normalizeName(tag.name), tag.id]))
    const missing = [...wanted].filter(([key]) => !idByName.has(key)).map(([, name]) => name)

    if (missing.length > 0 && !createMissing) {
      const available = tags.map(({ name }) => name).join(', ') || 'none yet'
      throw badRequest(`Unknown tags: ${missing.join(', ')}. Existing tags: ${available}`)
    }
    for (const name of missing) {
      const tag = await db.guestTag.create({ data: { weddingId, name } })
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
