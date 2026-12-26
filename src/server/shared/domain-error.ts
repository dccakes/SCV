/**
 * Shared kernel: errors that domain and application code throw.
 *
 * Business code describes WHAT went wrong (a kind); it never knows about HTTP or tRPC. The API
 * layer translates each kind to a transport error in one place (src/server/api/domain-error.ts),
 * so every router and every service gets the same mapping.
 *
 * Throw one of the subclasses below, or extend one for a domain-specific case:
 *
 *   export class SeatAlreadyTakenError extends ConflictError {
 *     constructor() { super('Guest was seated by another request at the same time') }
 *   }
 *
 * The message is shown to the user, so write it for them. Put technical detail in `cause`.
 *
 * This file must stay a leaf: it imports nothing from the app (enforced by dependency-cruiser).
 */

export type DomainErrorKind =
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'PRECONDITION_FAILED'

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind

  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = new.target.name
  }
}

/** The thing does not exist, or the caller may not know it exists. */
export class NotFoundError extends DomainError {
  readonly kind = 'NOT_FOUND'
}

/** The caller is known but not allowed to do this. */
export class ForbiddenError extends DomainError {
  readonly kind = 'FORBIDDEN'
}

/** The request breaks a business rule about its own data (bad dates, missing fields, limits). */
export class ValidationError extends DomainError {
  readonly kind = 'VALIDATION'
}

/** The request clashes with the current state (duplicates, concurrent edits). Retrying may work. */
export class ConflictError extends DomainError {
  readonly kind = 'CONFLICT'
}

/** The system is not in a state that allows this yet (RSVPs closed, setup incomplete). */
export class PreconditionFailedError extends DomainError {
  readonly kind = 'PRECONDITION_FAILED'
}
