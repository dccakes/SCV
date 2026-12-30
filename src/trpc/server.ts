import 'server-only'

import { headers } from 'next/headers'
import { cache } from 'react'

import { appRouter } from '~/server/api/root'
import { createCallerFactory, createTRPCContext } from '~/server/api/trpc'

/**
 * Creates a tRPC context for RSC calls, cached per request so multiple
 * tRPC calls in the same render share a single context (and single DB lookup).
 */
const createContext = cache(async () => {
  const heads = new Headers(await headers())
  heads.set('x-trpc-source', 'rsc')
  return createTRPCContext({ headers: heads, source: 'rsc' })
})

const createCaller = createCallerFactory(appRouter)

/**
 * Server-side tRPC caller for React Server Components.
 * Calls procedures directly in-process — no HTTP round-trip.
 */
export const api = createCaller(createContext)

// Bind long-running server actions to one checked context, including any calls after external I/O.
// Edit access is checked here because these actions change storage before their tRPC write.
export async function createWorkspaceCaller(expectedWeddingId: string) {
  const ctx = await createContext()
  if (!ctx.auth.userId || !expectedWeddingId || ctx.auth.activeWeddingId !== expectedWeddingId)
    return null
  const caller = createCaller(ctx)
  const workspace = await caller.wedding.getWorkspace()
  return workspace.capabilities.canEditPlanning ? caller : null
}
