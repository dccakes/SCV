/**
 * YOU PROBABLY DON'T NEED TO EDIT THIS FILE, UNLESS:
 * 1. You want to modify request context (see Part 1).
 * 2. You want to create a new middleware or type of procedure (see Part 3).
 *
 * TL;DR - This is where all the tRPC server stuff is created and plugged in. The pieces you will
 * need to use are documented accordingly near the end.
 */

import { initTRPC, TRPCError } from '@trpc/server'
import superjson from 'superjson'
import { z } from 'zod'
import { resolveTrpcEventName } from '~/lib/analytics/events'
import { auth } from '~/lib/auth'
import { toTRPCError } from '~/server/api/domain-error'
import { resolveWorkspaceScope } from '~/server/application/workspace/workspace-scope'
import type { ActiveOrganization, AuthzContext } from '~/server/authz/authorization.types'
import { db } from '~/server/db'
import { extractAnalyticsContext } from '~/server/infrastructure/analytics/analytics-context'
import { captureServerEvent } from '~/server/infrastructure/analytics/capture'
import { sanitizePayload } from '~/server/infrastructure/analytics/payload'
import { withProcedureSpan } from '~/server/infrastructure/observability/trpc-tracing'
import { enforceRateLimit, getClientIp, RateLimitError } from '~/server/infrastructure/rate-limit'
import { DomainError } from '~/server/shared/domain-error'

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * This helper generates the "internals" for a tRPC context. The API handler and RSC clients each
 * wrap this and provides the required context.
 *
 * @see https://trpc.io/docs/server/context
 */
export const createTRPCContext = async (opts: {
  headers: Headers
  /**
   * The adapter sets the source. Never derive it from client-controlled headers.
   */
  source?: 'rsc' | 'http'
}) => {
  const session = await auth.api.getSession({
    headers: opts.headers,
  })

  const userId = session?.user?.id ?? null
  const resolvedScope = userId
    ? await resolveWorkspaceScope({
        session,
        userId,
      })
    : {
        activeOrganization: null as ActiveOrganization | null,
        activeWeddingId: null as string | null,
      }

  return {
    db,
    auth: {
      userId,
      session: session,
      activeOrganization: resolvedScope.activeOrganization,
      activeWeddingId: resolvedScope.activeWeddingId,
    },
    ...opts,
  }
}

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer. We also parse
 * ZodErrors so that you get typesafety on the frontend if your procedure fails due to validation
 * errors on the backend.
 */
const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof z.ZodError
            ? (error.cause.flatten() as {
                formErrors: string[]
                fieldErrors: Record<string, string[] | undefined>
              })
            : null,
      },
    }
  },
})

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/server/api/routers" directory.
 */

/**
 * This is how you create new routers and sub-routers in your tRPC API.
 *
 * @see https://trpc.io/docs/router
 */
export const createTRPCRouter = t.router
export const createCallerFactory = t.createCallerFactory

/**
 * Analytics middleware
 *
 * Auto-instruments every successful mutation with a standardized PostHog event
 * (see `~/lib/analytics/events`). This is the primary backend instrumentation:
 * because it wraps the base procedure, every mutation across every router emits
 * a `{scope}.{object}.{action}` event with the wedding id, any guest token /
 * household, and the (sanitized) payload attached — without per-endpoint work.
 *
 * Capture is best-effort and runs after the resolver so it can also read the
 * result (public flows resolve the wedding id late). It never blocks or fails
 * the request.
 */
const analyticsMiddleware = t.middleware(async ({ ctx, path, type, next, getRawInput }) => {
  const result = await next()

  if (type === 'mutation' && result.ok) {
    try {
      const rawInput = await getRawInput().catch(() => undefined)
      const event = resolveTrpcEventName(path)
      const context = extractAnalyticsContext({
        ctx,
        input: rawInput,
        result: (result as { data?: unknown }).data,
      })
      captureServerEvent({
        event,
        context,
        properties: {
          trpc_path: path,
          payload: sanitizePayload(rawInput),
        },
      })
    } catch {
      // Never let analytics break a request.
    }
  }

  return result
})

/**
 * Tracing middleware
 *
 * Gives every procedure its own OpenTelemetry span (batched HTTP calls would
 * otherwise share one route span), linked to the PostHog person and session.
 */
const tracingMiddleware = t.middleware(({ ctx, path, type, next }) =>
  withProcedureSpan({ path, type, headers: ctx.headers, userId: ctx.auth?.userId }, () => next())
)

/**
 * Domain error middleware
 *
 * Services throw transport-agnostic errors from `~/server/shared/domain-error`. tRPC wraps any
 * non-tRPC error as INTERNAL_SERVER_ERROR with the original as `cause`; this turns those back into
 * the right client-facing code. It sits inside tracing so spans record the final status.
 */
const domainErrorMiddleware = t.middleware(async ({ next }) => {
  const result = await next()
  if (!result.ok && result.error.cause instanceof DomainError) {
    throw toTRPCError(result.error.cause)
  }
  return result
})

/**
 * Base procedure with tracing, domain error translation and analytics applied. All public
 * and protected procedures build on this so they behave the same everywhere.
 */
const baseProcedure = t.procedure
  .use(tracingMiddleware)
  .use(domainErrorMiddleware)
  .use(analyticsMiddleware)

/** Public procedures guarding a guessable secret get a much stricter limit. */
const STRICT_PUBLIC_PROCEDURES = new Set(['website.verifyWebsitePassword'])

/**
 * Per-IP rate limit for public procedures.
 *
 * The generous `publicTrpc` limit skips signed-in users (several public procedures such as
 * `user.get` are polled by the logged-in app) and in-process server-component reads (page loads
 * are not an abuse vector, and counting them would turn a crowd on one venue wifi into error
 * pages). The strict secret-guessing limit applies to EVERYONE, signed in or not, and to
 * server-component calls: accounts are cheap to create, so a session must not be a way around it.
 * Callers without headers or a usable IP (unit tests, loopback in local dev and CI) are skipped.
 */
const publicRateLimitMiddleware = t.middleware(async ({ ctx, path, next }) => {
  const strict = STRICT_PUBLIC_PROCEDURES.has(path)
  const exempt = !strict && (Boolean(ctx.auth?.userId) || ctx.source === 'rsc')
  const ip = exempt ? null : getClientIp(ctx.headers)

  if (ip) {
    const policy = strict ? 'publicTrpcStrict' : 'publicTrpc'
    const { allowed, retryAfterSeconds } = await enforceRateLimit(policy, `${path}:${ip}`)
    if (!allowed) {
      const cause = new RateLimitError(retryAfterSeconds)
      throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: cause.message, cause })
    }
  }
  return next()
})

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = baseProcedure.use(publicRateLimitMiddleware)

/**
 * Protected (authenticated) procedure
 *
 * If you want a query or mutation to ONLY be accessible to logged in users, use this. It verifies
 * the session is valid and guarantees `ctx.session.user` is not null.
 *
 * @see https://trpc.io/docs/procedures
 */
export const protectedProcedure = baseProcedure.use(({ ctx, next, type, path }) => {
  if (!ctx.auth?.userId) {
    throw new TRPCError({ code: 'UNAUTHORIZED' })
  }
  // The tab supplies a precondition, never authority. Keep using the server-resolved scope.
  if (ctx.source === 'http') {
    const expected = ctx.headers.get('x-expected-wedding-id')
    const scopedWrite =
      type === 'mutation' && path !== 'wedding.create' && path !== 'user.updateProfile'
    if (
      (scopedWrite && !expected) ||
      (expected !== null && expected !== ctx.auth.activeWeddingId)
    ) {
      throw new TRPCError({
        code: 'CONFLICT',
        message: 'Your active wedding changed. Reload before continuing.',
      })
    }
  }
  const authz: AuthzContext = {
    userId: ctx.auth.userId,
    activeOrganization: ctx.auth.activeOrganization,
  }
  return next({
    ctx: {
      // infers the `session` as non-nullable
      auth: { ...ctx.auth, userId: ctx.auth.userId },
      authz,
    },
  })
})
