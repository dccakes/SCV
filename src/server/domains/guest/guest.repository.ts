/**
 * Guest Domain - Repository
 *
 * Database operations for the Guest entity.
 * This layer handles all direct database access for guests.
 */

import type { GuestAgeGroup, Prisma, PrismaClient } from '@prisma/client'

import type { Guest, GuestWithInvitations } from '~/server/domains/guest/guest.types'
import { isUniqueConstraintError } from '~/server/infrastructure/prisma-errors'
import { ConflictError } from '~/server/shared/domain-error'

const toEmailTakenError = (error: unknown): unknown =>
  isUniqueConstraintError(error, 'email')
    ? new ConflictError('Another guest in this wedding already uses this email address', {
        cause: error,
      })
    : error

export class GuestRepository {
  constructor(private db: PrismaClient | Prisma.TransactionClient) {}

  /**
   * Find a guest by ID
   */
  async findById(id: number): Promise<Guest | null> {
    return this.db.guest.findUnique({
      where: { id },
    })
  }

  /**
   * Find a guest by ID with invitations
   */
  async findByIdWithInvitations(id: number): Promise<GuestWithInvitations | null> {
    return this.db.guest.findUnique({
      where: { id },
      include: {
        invitations: true,
        guestTagAssignments: {
          select: {
            guestTagId: true,
          },
        },
      },
    })
  }

  /**
   * Find all guests for a wedding
   */
  async findByWeddingId(weddingId: string): Promise<Guest[]> {
    return this.db.guest.findMany({
      where: { weddingId },
    })
  }

  /**
   * Find the IDs of all guests for a wedding
   */
  async findIdsByWeddingId(
    weddingId: string,
    options?: { excludeTagAlongs?: boolean }
  ): Promise<number[]> {
    const guests = await this.db.guest.findMany({
      where: { weddingId, ...(options?.excludeTagAlongs ? { isTagAlong: false } : {}) },
      select: { id: true },
    })
    return guests.map((guest) => guest.id)
  }

  /**
   * Find the IDs of tag-along guests who have no invitation to an event yet
   */
  async findUninvitedTagAlongIds(weddingId: string, eventId: string): Promise<number[]> {
    const guests = await this.db.guest.findMany({
      where: { weddingId, isTagAlong: true, invitations: { none: { eventId } } },
      select: { id: true },
    })
    return guests.map((guest) => guest.id)
  }

  /**
   * Find all guests for a household
   */
  async findByHouseholdId(householdId: string): Promise<Guest[]> {
    return this.db.guest.findMany({
      where: { householdId },
    })
  }

  /**
   * Find all guests for a household with invitations
   */
  async findByHouseholdIdWithInvitations(householdId: string): Promise<GuestWithInvitations[]> {
    return this.db.guest.findMany({
      where: { householdId },
      include: {
        invitations: true,
      },
    })
  }

  /**
   * Create a new guest with optional invitations and tags
   *
   * @throws ConflictError when the guest duplicates an existing one (same email in the wedding)
   */
  async create(data: {
    firstName: string
    lastName: string
    email?: string | null
    phone?: string | null
    householdId: string
    weddingId: string
    isPrimaryContact?: boolean
    ageGroup?: GuestAgeGroup | null
    isTagAlong?: boolean
    invitations?: Array<{
      eventId: string
      rsvp: string
      weddingId: string
    }>
    tagIds?: string[]
  }): Promise<Guest> {
    try {
      return await this.db.guest.create({
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email ?? null,
          phone: data.phone ?? null,
          householdId: data.householdId,
          weddingId: data.weddingId,
          isPrimaryContact: data.isPrimaryContact ?? false,
          ageGroup: data.ageGroup ?? null,
          isTagAlong: data.isTagAlong ?? false,
          invitations: data.invitations
            ? {
                createMany: {
                  data: data.invitations,
                },
              }
            : undefined,
          guestTagAssignments: data.tagIds
            ? {
                createMany: {
                  data: data.tagIds.map((tagId) => ({ guestTagId: tagId })),
                },
              }
            : undefined,
        },
      })
    } catch (error) {
      throw toEmailTakenError(error)
    }
  }

  /**
   * Update an existing guest
   *
   * @throws ConflictError when another guest in the wedding already uses the email
   */
  async update(
    id: number,
    data: {
      firstName?: string
      lastName?: string
      email?: string | null
      phone?: string | null
      ageGroup?: GuestAgeGroup | null
      isPrimaryContact?: boolean
      isTagAlong?: boolean
    }
  ): Promise<Guest> {
    try {
      return await this.db.guest.update({
        where: { id },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
          ageGroup: data.ageGroup,
          isPrimaryContact: data.isPrimaryContact,
          isTagAlong: data.isTagAlong,
        },
      })
    } catch (error) {
      throw toEmailTakenError(error)
    }
  }

  /**
   * Update a guest's contact details, only if the guest is in the given household and wedding.
   *
   * @returns false when no such guest exists in that scope
   * @throws ConflictError when another guest in the wedding already uses the email
   */
  async updateContactInHousehold(
    id: number,
    scope: { householdId: string; weddingId: string },
    data: { firstName: string; lastName: string; email: string | null; phone: string | null }
  ): Promise<boolean> {
    try {
      const { count } = await this.db.guest.updateMany({
        where: { id, householdId: scope.householdId, weddingId: scope.weddingId },
        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          phone: data.phone,
        },
      })
      return count === 1
    } catch (error) {
      throw toEmailTakenError(error)
    }
  }

  /**
   * Upsert a guest with optional invitations and tags
   * Note: Tags are only created in the CREATE branch. For updates, use updateTags() separately.
   *
   * @throws ConflictError when another guest in the wedding already uses the email
   */
  async upsert(
    id: number | undefined,
    data: {
      firstName: string
      lastName: string
      email?: string | null
      phone?: string | null
      householdId: string
      weddingId: string
      isPrimaryContact?: boolean
      ageGroup?: GuestAgeGroup | null
      isTagAlong?: boolean
    },
    invitations?: Array<{
      eventId: string
      rsvp: string
      weddingId: string
    }>,
    tagIds?: string[]
  ): Promise<Guest> {
    try {
      return await this.db.guest.upsert({
        where: { id: id ?? -1 },
        update: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email ?? null,
          phone: data.phone ?? null,
          isPrimaryContact: data.isPrimaryContact,
          ageGroup: data.ageGroup,
          isTagAlong: data.isTagAlong,
        },
        create: {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email ?? null,
          phone: data.phone ?? null,
          householdId: data.householdId,
          weddingId: data.weddingId,
          isPrimaryContact: data.isPrimaryContact ?? false,
          ageGroup: data.ageGroup ?? null,
          isTagAlong: data.isTagAlong ?? false,
          invitations: invitations
            ? {
                createMany: {
                  data: invitations,
                },
              }
            : undefined,
          guestTagAssignments: tagIds
            ? {
                createMany: {
                  data: tagIds.map((tagId) => ({ guestTagId: tagId })),
                },
              }
            : undefined,
        },
      })
    } catch (error) {
      throw toEmailTakenError(error)
    }
  }

  /**
   * Update guest tags
   * Replaces all existing tags with the provided list
   */
  async updateTags(guestId: number, tagIds: string[]): Promise<void> {
    // Delete existing tag assignments
    await this.db.guestTagAssignment.deleteMany({
      where: { guestId },
    })

    // Create new tag assignments if provided
    if (tagIds.length > 0) {
      await this.db.guestTagAssignment.createMany({
        data: tagIds.map((tagId) => ({
          guestId,
          guestTagId: tagId,
        })),
      })
    }
  }

  /**
   * Delete a guest
   */
  async delete(id: number): Promise<Guest> {
    return this.db.guest.delete({
      where: { id },
    })
  }

  /**
   * Delete multiple guests
   */
  async deleteMany(ids: number[]): Promise<{ count: number }> {
    return this.db.guest.deleteMany({
      where: {
        id: {
          in: ids,
        },
      },
    })
  }

  /**
   * Clear primary contact flag for all guests in a household
   */
  async clearPrimaryContactsByHousehold(householdId: string): Promise<{ count: number }> {
    return this.db.guest.updateMany({
      where: { householdId },
      data: { isPrimaryContact: false },
    })
  }

  /**
   * Check if a guest exists
   */
  async exists(id: number): Promise<boolean> {
    const guest = await this.db.guest.findUnique({
      where: { id },
      select: { id: true },
    })
    return guest !== null
  }

  /**
   * Check if a guest belongs to a wedding
   */
  async belongsToWedding(id: number, weddingId: string): Promise<boolean> {
    const guest = await this.db.guest.findFirst({
      where: { id, weddingId },
      select: { id: true },
    })
    return guest !== null
  }

  /**
   * Find a guest by email and wedding ID (used for duplicate self-fill registration checks)
   */
  async findByEmailAndWeddingId(email: string, weddingId: string): Promise<Guest | null> {
    return this.db.guest.findFirst({
      where: { email, weddingId },
    })
  }

  /**
   * Check if any of the emails belongs to a guest in the wedding, ignoring the given guests
   */
  async isAnyEmailTaken(
    weddingId: string,
    emails: string[],
    ignoredGuestIds: number[]
  ): Promise<boolean> {
    const guest = await this.db.guest.findFirst({
      where: { weddingId, email: { in: emails }, id: { notIn: ignoredGuestIds } },
      select: { id: true },
    })
    return guest !== null
  }

  /**
   * Count guests by wedding ID
   */
  async countByWeddingId(
    weddingId: string,
    options?: { excludeTagAlongs?: boolean }
  ): Promise<number> {
    return this.db.guest.count({
      where: {
        weddingId,
        ...(options?.excludeTagAlongs ? { isTagAlong: false } : {}),
      },
    })
  }

  /**
   * Count tag-along guests by wedding ID
   */
  async countTagAlongsByWeddingId(weddingId: string): Promise<number> {
    return this.db.guest.count({
      where: { weddingId, isTagAlong: true },
    })
  }

  /**
   * Count guests by IDs constrained to a wedding scope
   */
  async countByIdsInWedding(weddingId: string, guestIds: number[]): Promise<number> {
    return this.db.guest.count({
      where: {
        weddingId,
        id: { in: guestIds },
      },
    })
  }
}
