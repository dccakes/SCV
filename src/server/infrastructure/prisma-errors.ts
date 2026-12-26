import { Prisma } from '@prisma/client'

/**
 * A write broke a unique constraint. Repositories check this and throw a `ConflictError`, so
 * services never need to know Prisma's error codes.
 */
export const isUniqueConstraintError = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
