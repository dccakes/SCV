import { type ToolSet, tool, zodSchema } from 'ai'

import type { AgentToolContext } from '~/server/agent-tools/define-tool'
import { agentTools } from '~/server/agent-tools/registry'

/** The shared tools in the shape the AI SDK expects, for Etta. */
export function toAiSdkTools(ctx: AgentToolContext): ToolSet {
  return Object.fromEntries(
    agentTools.map((agentTool) => [
      agentTool.name,
      tool({
        description: agentTool.description,
        inputSchema: zodSchema(agentTool.input),
        execute: (input) => agentTool.execute(ctx, input),
      }),
    ])
  )
}
