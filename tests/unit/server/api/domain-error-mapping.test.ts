/** @jest-environment node */
import { TRPCError } from '@trpc/server'

jest.mock('~/lib/auth', () => ({
  auth: { api: { getSession: jest.fn().mockResolvedValue(null) } },
}))
jest.mock('~/server/db', () => ({ db: {} }))

import { toTRPCError } from '~/server/api/domain-error'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '~/server/api/trpc'
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  ValidationError,
} from '~/server/shared/domain-error'

describe('toTRPCError', () => {
  it.each([
    [new NotFoundError('Guest not found'), 'NOT_FOUND'],
    [new ForbiddenError('Not your wedding'), 'FORBIDDEN'],
    [new ValidationError('Name is required'), 'BAD_REQUEST'],
    [new ConflictError('Already seated'), 'CONFLICT'],
    [new PreconditionFailedError('RSVPs are closed'), 'PRECONDITION_FAILED'],
  ] as const)('should map %p to %s, keeping the message and cause', (domainError, code) => {
    const error = toTRPCError(domainError)

    expect(error).toBeInstanceOf(TRPCError)
    expect(error.code).toBe(code)
    expect(error.message).toBe(domainError.message)
    expect(error.cause).toBe(domainError)
  })
})

describe('procedures translate domain errors', () => {
  const router = createTRPCRouter({
    publicMissing: publicProcedure.query(() => {
      throw new NotFoundError('Website not found')
    }),
    protectedConflict: protectedProcedure.mutation(() => {
      throw new ConflictError('Someone else just moved this guest')
    }),
    crash: publicProcedure.query(() => {
      throw new Error('database is down')
    }),
  })

  const caller = router.createCaller({
    db: {},
    auth: { userId: 'user-1', session: null, activeOrganization: null, activeWeddingId: null },
  } as never)

  it('should return NOT_FOUND to the client when a service throws NotFoundError', async () => {
    await expect(caller.publicMissing()).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: 'Website not found',
    })
  })

  it('should return CONFLICT from protected procedures too', async () => {
    await expect(caller.protectedConflict()).rejects.toMatchObject({
      code: 'CONFLICT',
      message: 'Someone else just moved this guest',
    })
  })

  it('should leave unexpected errors as INTERNAL_SERVER_ERROR', async () => {
    await expect(caller.crash()).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' })
  })
})
