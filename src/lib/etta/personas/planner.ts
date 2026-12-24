/**
 * Planner Persona — Full tool set for authenticated couples
 *
 * The shared tools (also offered over MCP) cover reading and changing wedding data.
 * What is added here only makes sense inside Etta: memory, research, documents and
 * the suggestions that wait for the couple's approval.
 */

import { getBudgetTools } from '~/lib/etta/tools/budget'
import { getDocumentTools } from '~/lib/etta/tools/documents'
import { getMemoryTools } from '~/lib/etta/tools/memory'
import { getOutboundTools } from '~/lib/etta/tools/outbound'
import { getResearchTools } from '~/lib/etta/tools/research'
import { getSuggestionTools } from '~/lib/etta/tools/suggestions'
import { getVendorTools } from '~/lib/etta/tools/vendors'
import type { EttaContext } from '~/lib/etta/types'
import { requirePlannerAuthz } from '~/lib/etta/utils/authorization'
import { toAiSdkTools } from '~/server/agent-tools/adapters/ai-sdk'

export function getPlannerTools(ctx: EttaContext) {
  return {
    ...toAiSdkTools({
      authz: requirePlannerAuthz(ctx),
      weddingId: ctx.weddingId,
      actor: { type: 'etta', id: ctx.ettaActorId },
    }),
    ...getVendorTools(ctx),
    ...getBudgetTools(ctx),
    ...getSuggestionTools(ctx),
    ...getMemoryTools(ctx),
    ...getOutboundTools(ctx),
    ...getDocumentTools(ctx),
    ...getResearchTools(),
  }
}
