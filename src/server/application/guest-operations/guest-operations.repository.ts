import { Prisma, type PrismaClient } from '@prisma/client'

import { RSVP_STATUS, type RsvpStatus } from '~/lib/constants/rsvp'
import type {
  AddressFields,
  GuestSearchFilters,
  UpdateGuestInput,
} from '~/server/application/guest-operations/guest-operations.types'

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

export type GuestRow = Prisma.GuestGetPayload<{ select: typeof guestSelect }>
export type EventRow = { id: string; name: string; allowTagAlongs: boolean }

type GuestFields = Pick<UpdateGuestInput, 'firstName' | 'lastName' | 'email' | 'phone' | 'ageGroup'>
type NewGuestRow = Required<Omit<GuestFields, 'ageGroup'>> & {
  householdId: string
  ageGroup: NonNullable<GuestFields['ageGroup']>
  isTagAlong: boolean
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

/** Guest queries across households, events, invitations and tags, always within one wedding. */
export class GuestOperationsRepository {
  constructor(
    private db: Prisma.TransactionClient,
    /** Missing inside a transaction, which cannot start another. */
    private client?: PrismaClient
  ) {}

  /** Runs everything the callback does through its repository, or none of it. */
  async transaction<T>(work: (repository: GuestOperationsRepository) => Promise<T>): Promise<T> {
    if (!this.client) return work(this)
    return this.client.$transaction((tx) => work(new GuestOperationsRepository(tx)))
  }

  // ─── Guests ─────────────────────────────────────────────────────────────────

  async searchGuests(weddingId: string, filters: GuestSearchFilters, includeTagAlongs: boolean) {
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

    if (!includeTagAlongs) and.push({ isTagAlong: false })
    if (filters.eventId) {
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
    const [total, guests] = await Promise.all([
      this.db.guest.count({ where }),
      this.db.guest.findMany({
        where,
        select: guestSelect,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        take: filters.limit,
        skip: filters.offset,
      }),
    ])
    return { total, guests }
  }

  /** Every guest when no IDs are given. */
  async findGuestNames(weddingId: string, guestIds?: number[]) {
    return this.db.guest.findMany({
      where: { weddingId, id: guestIds && { in: guestIds } },
      select: { id: true, firstName: true, lastName: true, householdId: true, isTagAlong: true },
    })
  }

  async createGuest(
    weddingId: string,
    guest: NewGuestRow,
    invites: Record<string, string>,
    tagIds: string[]
  ): Promise<GuestRow> {
    return this.db.guest.create({
      data: {
        ...guest,
        weddingId,
        isPrimaryContact: false,
        invitations: {
          create: Object.entries(invites).map(([eventId, rsvp]) => ({ eventId, rsvp, weddingId })),
        },
        guestTagAssignments: { create: tagIds.map((guestTagId) => ({ guestTagId })) },
      },
      select: guestSelect,
    })
  }

  async updateGuest(
    weddingId: string,
    guestId: number,
    fields: GuestFields,
    tagIds: { add: string[]; remove: string[] }
  ): Promise<GuestRow> {
    await this.db.guest.update({ where: { id: guestId, weddingId }, data: fields })
    await this.db.guestTagAssignment.deleteMany({
      where: { guestId, guestTagId: { in: tagIds.remove } },
    })
    await this.db.guestTagAssignment.createMany({
      data: tagIds.add.map((guestTagId) => ({ guestId, guestTagId })),
      skipDuplicates: true,
    })
    return this.db.guest.findUniqueOrThrow({
      where: { id: guestId, weddingId },
      select: guestSelect,
    })
  }

  // ─── Households ─────────────────────────────────────────────────────────────

  async findHousehold(weddingId: string, householdId: string) {
    return this.db.household.findFirst({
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
  }

  async countHouseholds(weddingId: string, householdIds: string[]): Promise<number> {
    return this.db.household.count({ where: { weddingId, id: { in: householdIds } } })
  }

  async updateHousehold(
    weddingId: string,
    householdId: string,
    fields: AddressFields & { notes?: string | null }
  ): Promise<void> {
    await this.db.household.update({ where: { id: householdId, weddingId }, data: fields })
  }

  // ─── Events and invitations ─────────────────────────────────────────────────

  /** Every event when no IDs are given. */
  async findEvents(weddingId: string, eventIds?: string[]): Promise<EventRow[]> {
    return this.db.event.findMany({
      where: { weddingId, id: eventIds && { in: eventIds } },
      select: { id: true, name: true, allowTagAlongs: true },
    })
  }

  async findInvitations(weddingId: string, eventIds: string[], guestIds: number[]) {
    return this.db.invitation.findMany({
      where: { weddingId, eventId: { in: eventIds }, guestId: { in: guestIds } },
      select: { guestId: true, eventId: true, rsvp: true },
    })
  }

  async createInvitations(
    weddingId: string,
    rows: Array<{ guestId: number; eventId: string; rsvp: RsvpStatus }>
  ): Promise<void> {
    if (rows.length === 0) return
    await this.db.invitation.createMany({ data: rows.map((row) => ({ ...row, weddingId })) })
  }

  /** Changes only rows still at `from`, and returns how many that was. */
  async changeRsvps(
    weddingId: string,
    change: {
      eventId: string
      guestIds: number[]
      from: string
      to: RsvpStatus
      clearSubmission: boolean
    }
  ): Promise<number> {
    const { eventId, guestIds, from, to, clearSubmission } = change
    const { count } = await this.db.invitation.updateMany({
      where: { weddingId, eventId, guestId: { in: guestIds }, rsvp: from },
      data: { rsvp: to, ...(clearSubmission ? { submittedAt: null, submittedBy: null } : {}) },
    })
    return count
  }

  /** Every invited household when no IDs are given. */
  async findInvited(weddingId: string, eventId: string, householdIds?: string[]) {
    return this.db.invitation.findMany({
      where: {
        weddingId,
        eventId,
        rsvp: { not: RSVP_STATUS.NOT_INVITED },
        ...(householdIds ? { guest: { householdId: { in: householdIds } } } : {}),
      },
      select: { id: true, sentAt: true, guest: { select: { householdId: true } } },
    })
  }

  /** Never replaces an existing date. */
  async markSent(weddingId: string, invitationIds: string[], sentAt: Date): Promise<number> {
    const { count } = await this.db.invitation.updateMany({
      where: { weddingId, id: { in: invitationIds }, sentAt: null },
      data: { sentAt },
    })
    return count
  }

  // ─── Tags ───────────────────────────────────────────────────────────────────

  async findTags(weddingId: string) {
    return this.db.guestTag.findMany({
      where: { weddingId },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    })
  }

  async createTag(weddingId: string, name: string): Promise<{ id: string }> {
    return this.db.guestTag.create({ data: { weddingId, name }, select: { id: true } })
  }
}
