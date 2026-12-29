import { TRPCError } from '@trpc/server'
import type { DomainError, DomainErrorKind } from '~/server/shared/domain-error'

type TRPCErrorCode = TRPCError['code']

const CODE_BY_KIND: Readonly<Record<DomainErrorKind, TRPCErrorCode>> = {
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION: 'BAD_REQUEST',
  CONFLICT: 'CONFLICT',
  PRECONDITION_FAILED: 'PRECONDITION_FAILED',
}

/**
 * The single place where a domain error becomes a transport error. Applied to every procedure by
 * the domain-error middleware in trpc.ts; call it directly only at a non-tRPC entry point that
 * needs the same codes.
 */
export const toTRPCError = (error: DomainError): TRPCError =>
  new TRPCError({ code: CODE_BY_KIND[error.kind], message: error.message, cause: error })
