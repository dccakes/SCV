import { tool, zodSchema } from 'ai'
import { z } from 'zod'

import type { EttaContext } from '~/lib/etta/types'
import { requireEttaPermission } from '~/lib/etta/utils/authorization'
import { db } from '~/server/db'

export function getSuggestionTools(ctx: EttaContext) {
  return {
    get_pending_suggestions: tool({
      description: 'Lists saved message drafts and earlier suggestions that nobody has handled',
      inputSchema: zodSchema(z.object({})),
      execute: async () => {
        requireEttaPermission(ctx, { wedding: ['read'] })
        return db.ettaSuggestion.findMany({
          where: { weddingId: ctx.weddingId, status: 'pending' },
          orderBy: { createdAt: 'desc' },
          select: { id: true, summary: true, tier: true, actionType: true, createdAt: true },
        })
      },
    }),
  }
}
