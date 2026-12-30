import { Prisma } from '@prisma/client'

import { isUniqueConstraintError } from '~/server/infrastructure/prisma-errors'

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('failed', { code, clientVersion: 'test' })

const uniqueViolation = (...fields: string[]) =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    // Shape produced by @prisma/adapter-pg, which quotes mixed-case column names
    meta: { driverAdapterError: { cause: { constraint: { fields } } } },
  })

describe('isUniqueConstraintError', () => {
  it('can require the violated constraint to cover a given column', () => {
    const emailTaken = uniqueViolation('"weddingId"', 'email')

    expect(isUniqueConstraintError(emailTaken, 'email')).toBe(true)
    expect(isUniqueConstraintError(emailTaken, 'weddingId')).toBe(true)
    expect(isUniqueConstraintError(uniqueViolation('"guestId"', '"guestTagId"'), 'email')).toBe(
      false
    )
  })

  it('does not guess the column when Prisma gives no constraint details', () => {
    expect(isUniqueConstraintError(prismaError('P2002'), 'email')).toBe(false)
  })

  it('recognises a Prisma unique constraint violation', () => {
    expect(isUniqueConstraintError(prismaError('P2002'))).toBe(true)
  })

  it.each([
    prismaError('P2025'),
    new Error('P2002'),
    { code: 'P2002' },
    null,
  ])('ignores any other failure', (error) => {
    expect(isUniqueConstraintError(error)).toBe(false)
  })
})
