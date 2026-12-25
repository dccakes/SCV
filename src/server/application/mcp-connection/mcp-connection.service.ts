import type { McpConnectionRepository } from '~/server/application/mcp-connection/mcp-connection.repository'
import type { AuthzContext } from '~/server/authz/authorization.types'
import type { WorkspaceScopeRepository } from '~/server/authz/workspace-scope.repository'

export type ConnectableWedding = { organizationId: string; name: string }

/** Answers who may connect an assistant to which wedding. */
export class McpConnectionService {
  constructor(
    private repository: McpConnectionRepository,
    private scopeRepository: Pick<WorkspaceScopeRepository, 'findScopeForOrganization'>
  ) {}

  async listWeddings(userId: string): Promise<ConnectableWedding[]> {
    const weddings = await this.repository.findWeddingsForUser(userId)
    return weddings.flatMap(({ organizationId, brideFirstName, groomFirstName, nameOrder }) => {
      if (!organizationId) return []
      const names =
        nameOrder === 'GROOM_FIRST'
          ? [groomFirstName, brideFirstName]
          : [brideFirstName, groomFirstName]
      return [{ organizationId, name: names.join(' & ') }]
    })
  }

  async getClientName(clientId: string): Promise<string | null> {
    return (await this.repository.findClient(clientId))?.name ?? null
  }

  /**
   * The user's current role and wedding, or null when they no longer belong to it.
   * Called on every request, so removing someone or changing their role applies at once.
   */
  async resolveAccess(
    userId: string,
    organizationId: string
  ): Promise<{ authz: AuthzContext; weddingId: string } | null> {
    const scope = await this.scopeRepository.findScopeForOrganization(userId, organizationId)
    if (!scope?.weddingId) return null
    return {
      authz: { userId, activeOrganization: { organizationId, role: scope.role } },
      weddingId: scope.weddingId,
    }
  }
}
