import type { ModelMessage } from 'ai'
import type { WeddingNameOrder } from '~/lib/couple-names'
import type { AuthzContext } from '~/server/authz/authorization.types'

// ── Actor Types ──────────────────────────────────────────────────────────────

export type EttaActorType = 'couple' | 'guest' | 'couple-bot'

export type EttaPersona = 'planner' | 'concierge'

export type EttaToolsetMode = 'full' | 'memory-only'

// ── Request / Context ────────────────────────────────────────────────────────

export interface EttaRequest {
  actor: EttaActorType
  weddingId: string
  guestId?: number
  authz?: AuthzContext
  messages: ModelMessage[]
  toolsetMode?: EttaToolsetMode
  /** Stable id for one chat (web `useChat` id, Telegram identity). Groups AI traces. */
  conversationId?: string
  /** posthog-js session id from `X-POSTHOG-SESSION-ID`, linking traces to replays. */
  browserSessionId?: string
}

export interface EttaContext {
  weddingId: string
  ettaActorId: string
  actor: EttaActorType
  guestId?: number
  authz?: AuthzContext

  // Wedding snapshot injected into system prompt
  wedding: {
    groomFirstName: string
    groomLastName: string
    brideFirstName: string
    brideLastName: string
    nameOrder: WeddingNameOrder
  }
  guestCount: number
  eventCount: number
  events?: Array<{ id: string; name: string; date: string | null }>
  vendorCount: number
  pendingSuggestionCount: number
  recentMemories: string[]
}

// ── Action Tiers ─────────────────────────────────────────────────────────────

export type ActionTier = 'T0' | 'T1' | 'T2'

export type SuggestionStatus = 'pending' | 'approved' | 'dismissed' | 'executed'

// ── Permissions ──────────────────────────────────────────────────────────────

export const ETTA_DEFAULT_PERMISSIONS = [
  'read:wedding_core',
  'read:guests',
  'read:budget',
  'read:vendors',
  'read:timeline',
  'write:memory',
  'write:suggestions',
  'write:milestone_status',
  'write:tasks',
  'write:faq',
  'execute:approved_actions',
] as const

export type EttaPermission = (typeof ETTA_DEFAULT_PERMISSIONS)[number]

// ── Suggestion (shared by UI components) ─────────────────────────────────────

export interface EttaSuggestionView {
  id: string
  summary: string
  tier: 'T1' | 'T2'
  actionType: string
  createdAt: string
  payload: Record<string, unknown>
}

// ── Audit ────────────────────────────────────────────────────────────────────

export interface AuditEntry {
  weddingId: string
  actorId: string
  actorType: 'etta' | 'mcp' | 'couple' | 'guest' | 'couple-bot'
  action: string
  resourceType: string
  resourceId?: string
  tier?: ActionTier
  payload?: unknown
}
