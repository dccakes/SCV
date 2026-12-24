/**
 * @jest-environment node
 */

import { getConciergeTools } from '~/lib/etta/personas/concierge'
import { getPlannerTools } from '~/lib/etta/personas/planner'
import type { EttaContext } from '~/lib/etta/types'
import { agentTools } from '~/server/agent-tools/registry'

jest.mock('~/lib/auth', () => ({ auth: {} }))
jest.mock('~/server/db', () => ({ db: {} }))

const ctx: EttaContext = {
  weddingId: 'wedding-1',
  ettaActorId: 'etta-1',
  actor: 'couple',
  authz: { userId: 'user-1', activeOrganization: { organizationId: 'org-1', role: 'owner' } },
  wedding: { groomFirstName: 'A', groomLastName: 'B', brideFirstName: 'C', brideLastName: 'D' },
  guestCount: 0,
  eventCount: 0,
  vendorCount: 0,
  pendingSuggestionCount: 0,
  recentMemories: [],
}

const sharedNames = agentTools.map(({ name }) => name)

describe('Etta personas', () => {
  it('gives the planner every shared tool plus the Etta-only ones, with no name clashes', () => {
    const extra = Object.keys(getPlannerTools(ctx)).filter((name) => !sharedNames.includes(name))

    expect(new Set(sharedNames).size).toBe(sharedNames.length)
    expect(Object.keys(getPlannerTools(ctx))).toEqual(expect.arrayContaining(sharedNames))
    expect(extra.sort()).toEqual([
      'add_vendor',
      'draft_vendor_email',
      'get_pending_suggestions',
      'memory_read',
      'memory_write',
      'read_pdf',
      'send_whatsapp_blast',
      'upsert_budget_item',
      'web_search',
    ])
    // A shared tool must be the shared one, not an Etta version that replaced it.
    for (const { name, description } of agentTools) {
      expect(getPlannerTools(ctx)[name as keyof ReturnType<typeof getPlannerTools>]).toMatchObject({
        description,
      })
    }
  })

  it('never gives a guest a shared tool', () => {
    const concierge = Object.keys(getConciergeTools({ ...ctx, actor: 'guest', guestId: 1 }))
    expect(concierge.filter((name) => sharedNames.includes(name))).toEqual([])
  })
})
