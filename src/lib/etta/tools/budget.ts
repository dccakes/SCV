import { tool, zodSchema } from 'ai'
import { z } from 'zod'

import type { EttaContext } from '~/lib/etta/types'
import { requireEttaPermission } from '~/lib/etta/utils/authorization'
import { db } from '~/server/db'

// Etta only for now. Whether budget changes need approval is an open product decision,
// so this has not moved to the shared tools (src/server/agent-tools).

export function getBudgetTools(ctx: EttaContext) {
  return {
    upsert_budget_item: tool({
      description: 'Suggest a budget item change (requires couple approval)',
      inputSchema: zodSchema(
        z.object({
          category: z.string(),
          description: z.string(),
          estimated: z.number(),
          actual: z.number().optional(),
        })
      ),
      execute: async (params) => {
        requireEttaPermission(ctx, { wedding: ['update'] })
        const suggestion = await db.ettaSuggestion.create({
          data: {
            weddingId: ctx.weddingId,
            actorId: ctx.ettaActorId,
            actionType: 'upsert_budget_item',
            tier: 'T1',
            payload: params,
            summary: `Budget update: ${params.category} — ${params.description} ($${params.estimated})`,
            status: 'pending',
          },
        })

        return {
          status: 'pending' as const,
          message: 'Budget update suggestion created',
          suggestionId: suggestion.id,
        }
      },
    }),
  }
}
