import { Prisma } from '@prisma/client'
import { z } from 'zod'

/** Where `@prisma/adapter-pg` reports the violated columns; mixed-case names arrive quoted. */
const constraintMetaSchema = z.object({
  driverAdapterError: z.object({
    cause: z.object({ constraint: z.object({ fields: z.array(z.string()) }) }),
  }),
})

const violatedColumns = (meta: unknown): string[] => {
  const parsed = constraintMetaSchema.safeParse(meta)
  if (!parsed.success) return []
  return parsed.data.driverAdapterError.cause.constraint.fields.map((field) =>
    field.replaceAll('"', '')
  )
}

/**
 * A write broke a unique constraint. Repositories check this and throw a `ConflictError`, so
 * services never need to know Prisma's error codes.
 *
 * Pass `column` when a write can break more than one constraint, so the error blames the right one.
 */
export const isUniqueConstraintError = (error: unknown, column?: string): boolean => {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false
  if (error.code !== 'P2002') return false
  return column === undefined || violatedColumns(error.meta).includes(column)
}
