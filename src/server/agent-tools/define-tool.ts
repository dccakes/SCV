/**
 * Shared agent tools: one definition, loaded by both Etta and the MCP server.
 *
 * A tool only describes itself and calls services. Validation, permissions, audit and
 * error handling happen here, so both surfaces behave the same.
 */

import { TRPCError } from '@trpc/server'
import { getHTTPStatusCodeFromError } from '@trpc/server/http'
import { z } from 'zod'

import type { AuditEntry } from '~/lib/etta/types'
import { logAudit } from '~/lib/etta/utils/audit'
import { logger } from '~/lib/observability/logger'
import { toTRPCError } from '~/server/api/domain-error'
import type { AuthzContext, PermissionInput } from '~/server/authz/authorization.types'
import { requirePermission } from '~/server/authz/permission-checker'
import { DomainError } from '~/server/shared/domain-error'

export type AgentToolContext = {
  /** The signed-in user. A tool can never do more than this person can. */
  authz: AuthzContext
  weddingId: string
  /** Who the audit log credits: Etta's actor, or the user's MCP client. */
  actor: { type: Extract<AuditEntry['actorType'], 'etta' | 'mcp'>; id: string }
}

type ToolDefinition<Input extends z.ZodObject, Output extends object> = {
  name: string
  title: string
  description: string
  input: Input
  access: 'read' | 'write'
  /** Repeating the same call changes nothing further. */
  idempotent?: boolean
  permissions: PermissionInput
  run: (ctx: AgentToolContext, input: z.output<Input>) => Promise<Output>
  /** What a write changed, for the audit log. Keep names and contact details out of it. */
  auditChanges?: (output: Output) => unknown
}

export type AgentTool = Omit<
  ToolDefinition<z.ZodObject, object>,
  'run' | 'auditChanges' | 'permissions'
> & {
  execute: (ctx: AgentToolContext, input: unknown) => Promise<object>
}

const GENERIC_ERROR = 'Something went wrong on our side. The change may not have been saved'
const FORBIDDEN_ERROR = "This person's role in the wedding does not allow that"

export function defineAgentTool<Input extends z.ZodObject, Output extends object>(
  definition: ToolDefinition<Input, Output>
): AgentTool {
  const { run, auditChanges, permissions, ...description } = definition

  return {
    ...description,
    execute: async (ctx, rawInput) => {
      const input = definition.input.safeParse(rawInput)
      if (!input.success) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: z.prettifyError(input.error) })
      }

      const audit = (outcome: Record<string, unknown>) =>
        logAudit({
          weddingId: ctx.weddingId,
          actorId: ctx.actor.id,
          actorType: ctx.actor.type,
          action: definition.name,
          resourceType: 'agent_tool',
          payload: {
            userId: ctx.authz.userId,
            access: definition.access,
            ids: pickIds(input.data),
            fields: Object.keys(input.data),
            ...outcome,
          },
        })

      try {
        requirePermission(ctx.authz, permissions)
        const output = await run(ctx, input.data)
        await audit({ outcome: 'ok', changes: auditChanges?.(output) })
        return output
      } catch (error) {
        const safeError = toSafeError(error, definition.name)
        await audit({ outcome: safeError.code })
        throw safeError
      }
    },
  }
}

/** Expected errors keep their message; anything else could leak database details. */
function toSafeError(error: unknown, tool: string): TRPCError {
  if (error instanceof DomainError) return toTRPCError(error)
  if (error instanceof TRPCError && getHTTPStatusCodeFromError(error) < 500) {
    // Permission errors carry no message of their own, so the code stands in for it.
    return error.message === 'FORBIDDEN'
      ? new TRPCError({ code: 'FORBIDDEN', message: FORBIDDEN_ERROR })
      : error
  }
  logger.error('Agent tool failed', { component: 'agent-tools', tool }, error)
  return new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: GENERIC_ERROR, cause: error })
}

/** Records which rows a call touched without copying names or contact details. */
function pickIds(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([key]) => /Ids?$/.test(key)))
}
