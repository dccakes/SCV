import { Prisma } from '@prisma/client'

import { isUniqueConstraintError } from '~/server/infrastructure/prisma-errors'

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('failed', { code, clientVersion: 'test' })

describe('isUniqueConstraintError', () => {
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
