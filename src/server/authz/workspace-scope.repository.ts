import { randomUUID } from 'node:crypto'

import type { OrganizationRole } from '~/server/authz/wedding-organization'
import type { WorkspaceScopeRow } from '~/server/authz/workspace-scope-resolver'
import { db } from '~/server/db'

export type WorkspaceChoiceRow = WorkspaceScopeRow & {
  groomFirstName: string
  groomLastName: string
  brideFirstName: string
  brideLastName: string
  nameOrder: 'BRIDE_FIRST' | 'GROOM_FIRST'
}

/** A wedding created before workspaces existed, with everyone linked to it. */
export type OrganizationlessWedding = {
  weddingId: string
  groomFirstName: string
  brideFirstName: string
  members: Array<{ userId: string; role: string }>
}

export type AttachOrganizationInput = {
  weddingId: string
  name: string
  slug: string
  members: Array<{ userId: string; role: OrganizationRole }>
}

/** Thrown inside the transaction to roll it back when another request won the race. */
class AlreadyLinkedError extends Error {}

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'

export class WorkspaceScopeRepository {
  async findScopeForOrganization(
    userId: string,
    organizationId: string
  ): Promise<WorkspaceScopeRow | undefined> {
    const rows = await db.$queryRaw<WorkspaceScopeRow[]>`
      SELECT
        m."organizationId" AS "organizationId",
        FALSE AS "isPrimaryWedding",
        m."role" AS "role",
        w."id" AS "weddingId"
      FROM "member" m
      LEFT JOIN "Wedding" w ON w."organizationId" = m."organizationId"
      WHERE m."userId" = ${userId}
        AND m."organizationId" = ${organizationId}
      ORDER BY m."createdAt" ASC
      LIMIT 1
    `

    return rows[0]
  }

  async findCandidateScopes(userId: string): Promise<WorkspaceScopeRow[]> {
    return db.$queryRaw<WorkspaceScopeRow[]>`
      SELECT
        m."organizationId" AS "organizationId",
        COALESCE(BOOL_OR(uw."isPrimary"), FALSE) AS "isPrimaryWedding",
        m."role" AS "role",
        w."id" AS "weddingId"
      FROM "member" m
      JOIN "Wedding" w ON w."organizationId" = m."organizationId"
      LEFT JOIN "UserWedding" uw
        ON uw."userId" = m."userId"
       AND uw."weddingId" = w."id"
      WHERE m."userId" = ${userId}
      GROUP BY
        m."organizationId",
        m."role",
        w."id"
      ORDER BY
        COALESCE(BOOL_OR(uw."isPrimary"), FALSE) DESC,
        MIN(m."createdAt") ASC
    `
  }

  async findWorkspaceChoices(userId: string): Promise<WorkspaceChoiceRow[]> {
    return db.$queryRaw<WorkspaceChoiceRow[]>`
      SELECT
        m."organizationId" AS "organizationId",
        COALESCE(BOOL_OR(uw."isPrimary"), FALSE) AS "isPrimaryWedding",
        m."role" AS "role",
        w."id" AS "weddingId",
        w."groomFirstName" AS "groomFirstName",
        w."groomLastName" AS "groomLastName",
        w."brideFirstName" AS "brideFirstName",
        w."brideLastName" AS "brideLastName",
        w."nameOrder" AS "nameOrder"
      FROM "member" m
      JOIN "Wedding" w ON w."organizationId" = m."organizationId"
      LEFT JOIN "UserWedding" uw
        ON uw."userId" = m."userId"
       AND uw."weddingId" = w."id"
      WHERE m."userId" = ${userId}
      GROUP BY
        m."organizationId",
        m."role",
        w."id",
        w."groomFirstName",
        w."groomLastName",
        w."brideFirstName",
        w."brideLastName",
        w."nameOrder"
      ORDER BY
        COALESCE(BOOL_OR(uw."isPrimary"), FALSE) DESC,
        MIN(m."createdAt") ASC
    `
  }

  async getLastActiveOrganizationId(userId: string): Promise<string | null> {
    const rows = await db.$queryRaw<Array<{ lastActiveOrganizationId: string | null }>>`
      SELECT "lastActiveOrganizationId"
      FROM "User"
      WHERE "id" = ${userId}
      LIMIT 1
    `

    return rows[0]?.lastActiveOrganizationId ?? null
  }

  async persistSwitch(
    userId: string,
    token: string,
    organizationId: string,
    expectedOrganizationId: string | null
  ): Promise<boolean> {
    return db.$transaction(async (tx) => {
      const { count } = await tx.session.updateMany({
        where: {
          userId,
          token,
          activeOrganizationId: expectedOrganizationId,
          expiresAt: { gt: new Date() },
        },
        data: { activeOrganizationId: organizationId },
      })
      if (count !== 1) return false
      await tx.user.update({
        where: { id: userId },
        data: { lastActiveOrganizationId: organizationId },
      })
      return true
    })
  }

  async setActiveOrganizationId(
    sessionToken: string | null,
    organizationId: string | null,
    previousOrganizationId: string | null = null
  ): Promise<void> {
    if (!sessionToken) {
      return
    }

    await db.$executeRaw`
      UPDATE "Session"
      SET "activeOrganizationId" = ${organizationId}
      WHERE "token" = ${sessionToken}
        AND "activeOrganizationId" IS NOT DISTINCT FROM ${previousOrganizationId}
    `
  }

  async findOrganizationlessWedding(userId: string): Promise<OrganizationlessWedding | null> {
    const link = await db.userWedding.findFirst({
      where: { userId, wedding: { organizationId: null } },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      select: {
        wedding: {
          select: {
            id: true,
            groomFirstName: true,
            brideFirstName: true,
            userWeddings: { select: { userId: true, role: true } },
          },
        },
      },
    })
    if (!link) return null

    const { wedding } = link
    return {
      weddingId: wedding.id,
      groomFirstName: wedding.groomFirstName,
      brideFirstName: wedding.brideFirstName,
      members: wedding.userWeddings,
    }
  }

  /**
   * Gives the wedding its workspace and links it, atomically. Returns false,
   * with nothing written, when a concurrent request linked the wedding first.
   *
   * An organization already on the wedding's slug is adopted only when it is
   * empty and unlinked: the footprint of an interrupted migration, which
   * creates the organization, links it, then adds members. Anything else on
   * that slug is never adopted, because any signed-in user can create an
   * organization with any slug and becomes its owner; adopting it would hand
   * them the wedding. The wedding then gets a fresh workspace on a suffixed
   * slug instead, so a squatted slug can't block the repair either.
   */
  async attachOrganization(input: AttachOrganizationInput): Promise<boolean> {
    try {
      await db.$transaction(async (tx) => {
        const existing = await tx.organization.findUnique({
          where: { slug: input.slug },
          select: {
            id: true,
            members: { select: { userId: true } },
            weddings: { select: { id: true } },
          },
        })
        const adoptable =
          existing !== null && existing.members.length === 0 && existing.weddings.length === 0

        let organizationId: string
        if (adoptable) {
          organizationId = existing.id
          await tx.member.createMany({
            data: input.members.map((member) => ({
              id: randomUUID(),
              organizationId,
              userId: member.userId,
              role: member.role,
            })),
          })
        } else {
          const organization = await tx.organization.create({
            data: {
              id: randomUUID(),
              name: input.name,
              slug: existing ? `${input.slug}-${randomUUID().slice(0, 8)}` : input.slug,
              members: {
                create: input.members.map((member) => ({
                  id: randomUUID(),
                  userId: member.userId,
                  role: member.role,
                })),
              },
            },
          })
          organizationId = organization.id
        }

        const linked = await tx.wedding.updateMany({
          where: { id: input.weddingId, organizationId: null },
          data: { organizationId },
        })
        if (linked.count === 0) throw new AlreadyLinkedError()
      })
      return true
    } catch (error) {
      if (error instanceof AlreadyLinkedError || isUniqueViolation(error)) return false
      throw error
    }
  }
}
