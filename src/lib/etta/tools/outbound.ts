import { tool, zodSchema } from 'ai'
import { z } from 'zod'

import type { EttaContext } from '~/lib/etta/types'
import { requireEttaPermission } from '~/lib/etta/utils/authorization'
import { db } from '~/server/db'

const DRAFT_NOTICE = 'Draft saved. Nothing was sent. Show the full text so it can be copied.'

export function getOutboundTools(ctx: EttaContext) {
  return {
    draft_whatsapp_message: tool({
      description:
        'Save a draft WhatsApp message for guests. It is never sent: show the couple the full text so they can send it themselves',
      inputSchema: zodSchema(
        z.object({
          message: z.string(),
          recipientFilter: z.string().optional(),
        })
      ),
      execute: async ({ message, recipientFilter }) => {
        requireEttaPermission(ctx, { guest_invitation: ['send'] })
        const suggestion = await db.ettaSuggestion.create({
          data: {
            weddingId: ctx.weddingId,
            actorId: ctx.ettaActorId,
            actionType: 'draft_whatsapp_message',
            tier: 'T2',
            summary: 'Draft WhatsApp message to guests',
            payload: { message, recipientFilter },
            status: 'pending',
          },
        })
        return {
          suggestionId: suggestion.id,
          status: 'draft_not_sent',
          message: DRAFT_NOTICE,
        }
      },
    }),

    draft_vendor_email: tool({
      description:
        'Save a draft email to a vendor. It is never sent: show the couple the full text so they can send it themselves',
      inputSchema: zodSchema(
        z.object({
          vendorId: z.string(),
          subject: z.string(),
          body: z.string(),
        })
      ),
      execute: async ({ vendorId, subject, body }) => {
        requireEttaPermission(ctx, { guest_invitation: ['send'] })
        const suggestion = await db.ettaSuggestion.create({
          data: {
            weddingId: ctx.weddingId,
            actorId: ctx.ettaActorId,
            actionType: 'draft_vendor_email',
            tier: 'T2',
            summary: `Draft email to vendor: ${subject}`,
            payload: { vendorId, subject, body },
            status: 'pending',
          },
        })
        return {
          suggestionId: suggestion.id,
          status: 'draft_not_sent',
          message: DRAFT_NOTICE,
        }
      },
    }),
  }
}
