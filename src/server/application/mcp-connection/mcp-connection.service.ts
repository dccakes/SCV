import { formatCoupleNames } from '~/lib/couple-names'
import type { McpConnectionRepository } from '~/server/application/mcp-connection/mcp-connection.repository'
import type { AuthzContext } from '~/server/authz/authorization.types'
import { readWorkspaceCapabilities } from '~/server/authz/workspace-capabilities'
import type { WorkspaceScopeRepository } from '~/server/authz/workspace-scope.repository'

export type ConnectableWedding = { organizationId: string; name: string }

/** Answers who may connect an assistant to which wedding. */
export class McpConnectionService {
  constructor(
    private repository: McpConnectionRepository,
    private scopeRepository: Pick<
      WorkspaceScopeRepository,
      'findScopeForOrganization' | 'findWorkspaceChoices'
    >
  ) {}

  async listWeddings(userId: string): Promise<ConnectableWedding[]> {
    const weddings = await this.scopeRepository.findWorkspaceChoices(userId)
    return weddings
      .filter(({ role }) => readWorkspaceCapabilities(role).canViewPlanning)
      .map((wedding) => ({
        organizationId: wedding.organizationId,
        name: formatCoupleNames(wedding),
      }))
  }

  async getClientName(clientId: string): Promise<string | null> {
    return (await this.repository.findClient(clientId))?.name ?? null
  }

  /**
   * The user's current role and wedding, or null when they can no longer plan it.
   * Called on every request, so removing someone or changing their role applies at once.
   */
  async resolveAccess(
    userId: string,
    organizationId: string
  ): Promise<{ authz: AuthzContext; weddingId: string } | null> {
    const scope = await this.scopeRepository.findScopeForOrganization(userId, organizationId)
    if (!scope?.weddingId || !readWorkspaceCapabilities(scope.role).canViewPlanning) return null
    return {
      authz: { userId, activeOrganization: { organizationId, role: scope.role } },
      weddingId: scope.weddingId,
    }
  }
}
