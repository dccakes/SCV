/**
 * @jest-environment node
 */

import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { logAudit } from '~/lib/etta/utils/audit'
import { type AgentToolContext, defineAgentTool } from '~/server/agent-tools/define-tool'
import { NotFoundError } from '~/server/shared/domain-error'

jest.mock('~/lib/etta/utils/audit', () => ({ logAudit: jest.fn() }))
jest.mock('~/lib/observability/logger', () => ({ logger: { error: jest.fn() } }))

const mockLogAudit = logAudit as jest.Mock

const contextFor = (role: string): AgentToolContext => ({
  authz: { userId: 'user-1', activeOrganization: { organizationId: 'org-1', role } },
  weddingId: 'wedding-1',
  actor: { type: 'mcp', id: 'user-1' },
})

const makeTool = (run: jest.Mock) =>
  defineAgentTool({
    name: 'update_thing',
    title: 'Update thing',
    description: 'Test tool',
    access: 'write',
    permissions: { guest: ['update'] },
    input: z.strictObject({ guestId: z.number(), email: z.string().optional() }),
    run,
    auditChanges: () => ({ done: true }),
  })

describe('defineAgentTool', () => {
  it('runs, then audits which rows and fields changed without copying the values', async () => {
    const run = jest.fn().mockResolvedValue({ ok: true })

    await expect(
      makeTool(run).execute(contextFor('member'), { guestId: 7, email: 'private@example.com' })
    ).resolves.toEqual({ ok: true })

    expect(mockLogAudit).toHaveBeenCalledWith({
      weddingId: 'wedding-1',
      actorId: 'user-1',
      actorType: 'mcp',
      action: 'update_thing',
      resourceType: 'agent_tool',
      payload: {
        userId: 'user-1',
        access: 'write',
        ids: { guestId: 7 },
        fields: ['guestId', 'email'],
        outcome: 'ok',
        changes: { done: true },
      },
    })
    expect(JSON.stringify(mockLogAudit.mock.calls)).not.toContain('private@example.com')
  })

  it('refuses a role without permission before running, and records the attempt', async () => {
    const run = jest.fn()

    await expect(makeTool(run).execute(contextFor('viewer'), { guestId: 7 })).rejects.toMatchObject(
      {
        code: 'FORBIDDEN',
        message: expect.stringContaining('role'),
      }
    )

    expect(run).not.toHaveBeenCalled()
    expect(mockLogAudit.mock.calls[0]?.[0].payload.outcome).toBe('FORBIDDEN')
  })

  it('refuses unknown fields and explains invalid input', async () => {
    const run = jest.fn()

    await expect(
      makeTool(run).execute(contextFor('member'), { guestId: 'seven', surprise: true })
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: expect.stringContaining('guestId') })
    expect(run).not.toHaveBeenCalled()
  })

  it('keeps expected error messages and hides unexpected ones', async () => {
    const expected = new TRPCError({ code: 'CONFLICT', message: 'Already exists' })
    await expect(
      makeTool(jest.fn().mockRejectedValue(expected)).execute(contextFor('member'), { guestId: 7 })
    ).rejects.toBe(expected)

    await expect(
      makeTool(jest.fn().mockRejectedValue(new NotFoundError('Guest not found'))).execute(
        contextFor('member'),
        { guestId: 7 }
      )
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Guest not found' })

    const leaky = new Error('Invalid prisma.guest.update() at db.internal:5432')
    const error = await makeTool(jest.fn().mockRejectedValue(leaky))
      .execute(contextFor('member'), { guestId: 7 })
      .catch((caught: unknown) => caught)
    expect(error).toMatchObject({ code: 'INTERNAL_SERVER_ERROR', cause: leaky })
    expect((error as Error).message).not.toContain('prisma')
  })
})
