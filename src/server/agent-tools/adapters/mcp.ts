import { McpServer } from '@modelcontextprotocol/server'
import { TRPCError } from '@trpc/server'
import { getHTTPStatusCodeFromError } from '@trpc/server/http'

import type { AgentToolContext } from '~/server/agent-tools/define-tool'
import { AGENT_TOOL_GUIDANCE } from '~/server/agent-tools/guidance'
import { agentTools } from '~/server/agent-tools/registry'
import { captureServerException } from '~/server/infrastructure/observability/capture-exception'

/**
 * An MCP server offering the shared tools, bound to one user and one wedding.
 *
 * The caller must already have verified who the user is and that they belong to the
 * wedding. Build a new server for every request, so a role change applies at once.
 */
export function createMcpServer(ctx: AgentToolContext): McpServer {
  const server = new McpServer(
    { name: 'oswp', title: 'Wedding planner', version: '1.0.0' },
    { instructions: AGENT_TOOL_GUIDANCE.join('\n') }
  )

  for (const agentTool of agentTools) {
    server.registerTool(
      agentTool.name,
      {
        title: agentTool.title,
        description: agentTool.description,
        inputSchema: agentTool.input,
        annotations: {
          readOnlyHint: agentTool.access === 'read',
          // Updates replace earlier values, which the protocol counts as destructive.
          destructiveHint: agentTool.access === 'write' && Boolean(agentTool.idempotent),
          idempotentHint: agentTool.access === 'read' || Boolean(agentTool.idempotent),
          openWorldHint: false,
        },
      },
      async (input) => {
        try {
          const output = await agentTool.execute(ctx, input)
          return { content: [{ type: 'text' as const, text: JSON.stringify(output) }] }
        } catch (error) {
          await reportUnexpected(error, ctx, agentTool.name)
          const text = error instanceof TRPCError ? error.message : 'Something went wrong'
          return { isError: true, content: [{ type: 'text' as const, text }] }
        }
      }
    )
  }

  return server
}

async function reportUnexpected(
  error: unknown,
  ctx: AgentToolContext,
  toolName: string
): Promise<void> {
  if (error instanceof TRPCError && getHTTPStatusCodeFromError(error) < 500) return
  await captureServerException(error, {
    userId: ctx.authz.userId,
    properties: { source: 'mcp-tool', tool_name: toolName, wedding_id: ctx.weddingId },
  })
}
