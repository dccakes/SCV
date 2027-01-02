import type { AgentTool } from '~/server/agent-tools/define-tool'
import { budgetTools } from '~/server/agent-tools/tools/budget'
import { eventTools } from '~/server/agent-tools/tools/events'
import { guestTools } from '~/server/agent-tools/tools/guests'
import { planningTools } from '~/server/agent-tools/tools/planning'
import { taskTools } from '~/server/agent-tools/tools/tasks'
import { vendorTools } from '~/server/agent-tools/tools/vendors'

/**
 * Every shared tool. Etta and the MCP server both load this list, so adding a tool here
 * adds it to both. Never give it to the guest concierge: these tools act as a planner.
 */
export const agentTools: readonly AgentTool[] = [
  ...planningTools,
  ...guestTools,
  ...eventTools,
  ...taskTools,
  ...vendorTools,
  ...budgetTools,
]
