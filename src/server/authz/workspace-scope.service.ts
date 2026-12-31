import {
  buildWeddingOrganizationName,
  buildWeddingOrganizationSlug,
  mapLegacyRole,
} from '~/server/authz/wedding-organization'
import { readWorkspaceCapabilities } from '~/server/authz/workspace-capabilities'
import type {
  WorkspaceChoiceRow,
  WorkspaceScopeRepository,
} from '~/server/authz/workspace-scope.repository'
import { decideWorkspaceScope } from '~/server/authz/workspace-scope-resolver'
import { ConflictError } from '~/server/shared/domain-error'

type WorkspaceScope = {
  activeOrganization: {
    organizationId: string
    role: string | null
  } | null
  activeWeddingId: string | null
}

type ResolveWorkspaceScopeInput = {
  userId: string
  sessionToken: string | null
  sessionActiveOrganizationId: string | null
}

type SwitchWorkspaceInput = {
  expectedOrganizationId: string | null
  userId: string
  sessionToken: string | null
  organizationId: string
}

type WorkspaceScopeRepositoryContract = Pick<
  WorkspaceScopeRepository,
  | 'findCandidateScopes'
  | 'findScopeForOrganization'
  | 'findWorkspaceChoices'
  | 'setActiveOrganizationId'
  | 'getLastActiveOrganizationId'
  | 'persistSwitch'
  | 'findOrganizationlessWedding'
  | 'attachOrganization'
>

function canPlan(scope: { weddingId: string | null; role: string | null }) {
  return Boolean(scope.weddingId) && readWorkspaceCapabilities(scope.role).canViewPlanning
}

/**
 * Honor the wedding the user last chose. Without a choice, only consider view-only weddings when
 * there is none they can edit.
 */
function defaultCandidates<T extends { organizationId: string; role: string | null }>(
  scopes: T[],
  lastActiveOrganizationId: string | null
): T[] {
  if (scopes.some((scope) => scope.organizationId === lastActiveOrganizationId)) return scopes
  const editable = scopes.filter((scope) => readWorkspaceCapabilities(scope.role).canEditPlanning)
  return editable.length > 0 ? editable : scopes
}

export class WorkspaceScopeService {
  constructor(private repository: WorkspaceScopeRepositoryContract) {}

  async resolve(input: ResolveWorkspaceScopeInput): Promise<WorkspaceScope> {
    const scope = await this.resolveOnce(input)
    if (scope.activeOrganization) return scope

    // No workspace: maybe their wedding predates workspaces (or was created
    // while onboarding skipped them). Give it one, then resolve into it.
    // Brand-new users have no wedding and fall through to onboarding.
    if (await this.attachWorkspaceToOrganizationlessWedding(input.userId)) {
      // An empty first resolution cleared any stale organization before this retry.
      return this.resolveOnce({ ...input, sessionActiveOrganizationId: null })
    }
    return scope
  }

  /**
   * Mirrors the one-time migration (scripts/migrate-user-weddings-to-organizations):
   * a workspace named after the couple, with every linked user as a member.
   * True when the wedding now has a workspace, including when a concurrent
   * request attached it first.
   */
  private async attachWorkspaceToOrganizationlessWedding(userId: string): Promise<boolean> {
    const wedding = await this.repository.findOrganizationlessWedding(userId)
    if (!wedding) return false

    await this.repository.attachOrganization({
      weddingId: wedding.weddingId,
      name: buildWeddingOrganizationName(wedding),
      slug: buildWeddingOrganizationSlug(wedding.weddingId),
      members: wedding.members.map((member) => ({
        userId: member.userId,
        role: mapLegacyRole(member.role),
      })),
    })
    return true
  }

  private async resolveOnce(input: ResolveWorkspaceScopeInput): Promise<WorkspaceScope> {
    const { userId, sessionToken, sessionActiveOrganizationId } = input

    const scopedSessionRow = sessionActiveOrganizationId
      ? await this.repository.findScopeForOrganization(userId, sessionActiveOrganizationId)
      : undefined

    // A background request from another device must never change the user's choice.
    if (scopedSessionRow && canPlan(scopedSessionRow)) {
      return {
        activeOrganization: {
          organizationId: scopedSessionRow.organizationId,
          role: scopedSessionRow.role,
        },
        activeWeddingId: scopedSessionRow.weddingId,
      }
    }

    const [lastActiveOrganizationId, candidates] = await Promise.all([
      this.repository.getLastActiveOrganizationId(userId),
      this.repository.findCandidateScopes(userId),
    ])
    const accessible = candidates.filter(canPlan)
    // Preserve the non-planning home for users with no viewable wedding, never prefer it over one.
    const decision = decideWorkspaceScope({
      sessionActiveOrganizationId,
      lastActiveOrganizationId: accessible.length ? lastActiveOrganizationId : null,
      scopedSessionRow: accessible.length ? undefined : scopedSessionRow,
      candidateScopes: accessible.length
        ? defaultCandidates(accessible, lastActiveOrganizationId)
        : candidates,
    })
    if (decision.clearSessionActiveOrganizationId || decision.persistActiveOrganizationId) {
      // Only repair the session we read. A concurrent explicit switch takes precedence.
      await this.repository.setActiveOrganizationId(
        sessionToken,
        decision.persistActiveOrganizationId,
        sessionActiveOrganizationId
      )
    }

    return {
      activeOrganization: decision.activeOrganization,
      activeWeddingId: decision.activeWeddingId,
    }
  }

  async listMyWorkspaces(userId: string): Promise<WorkspaceChoiceRow[]> {
    return (await this.repository.findWorkspaceChoices(userId)).filter(canPlan)
  }

  async switchWorkspace(input: SwitchWorkspaceInput): Promise<WorkspaceScope | null> {
    const { userId, sessionToken, organizationId } = input

    if (!sessionToken) return null
    const scope = await this.repository.findScopeForOrganization(userId, organizationId)

    if (!scope || !canPlan(scope)) return null
    // Two tabs may both have passed the HTTP guard before either transaction ran.
    const switched = await this.repository.persistSwitch(
      userId,
      sessionToken,
      organizationId,
      input.expectedOrganizationId
    )
    if (!switched) throw new ConflictError('Your active wedding changed. Reload before continuing.')

    return {
      activeOrganization: {
        organizationId: scope.organizationId,
        role: scope.role,
      },
      activeWeddingId: scope.weddingId,
    }
  }
}
