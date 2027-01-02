import { McpConnectionRepository } from '~/server/application/mcp-connection/mcp-connection.repository'
import { McpConnectionService } from '~/server/application/mcp-connection/mcp-connection.service'
import { WorkspaceScopeRepository } from '~/server/authz/workspace-scope.repository'
import { db } from '~/server/infrastructure/database'

export const mcpConnectionService = new McpConnectionService(
  new McpConnectionRepository(db),
  new WorkspaceScopeRepository()
)

export {
  type ConnectableWedding,
  McpConnectionService,
} from '~/server/application/mcp-connection/mcp-connection.service'
