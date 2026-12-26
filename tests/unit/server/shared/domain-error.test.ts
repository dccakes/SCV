import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  ValidationError,
} from '~/server/shared/domain-error'

describe('DomainError', () => {
  it.each([
    [NotFoundError, 'NOT_FOUND', 'NotFoundError'],
    [ForbiddenError, 'FORBIDDEN', 'ForbiddenError'],
    [ValidationError, 'VALIDATION', 'ValidationError'],
    [ConflictError, 'CONFLICT', 'ConflictError'],
    [PreconditionFailedError, 'PRECONDITION_FAILED', 'PreconditionFailedError'],
  ] as const)('%p should carry kind %s and a readable name', (ErrorClass, kind, name) => {
    const error = new ErrorClass('Guest not found')

    expect(error).toBeInstanceOf(DomainError)
    expect(error).toBeInstanceOf(Error)
    expect(error.kind).toBe(kind)
    expect(error.name).toBe(name)
    expect(error.message).toBe('Guest not found')
  })

  it('should keep the underlying cause for logging', () => {
    const cause = new Error('unique constraint failed')
    const error = new ConflictError('Someone else just moved this guest', { cause })

    expect(error.cause).toBe(cause)
  })

  it('should let a domain define its own specific error on top of a kind', () => {
    class SeatTakenError extends ConflictError {
      constructor() {
        super('Guest was seated by another request at the same time')
      }
    }

    const error = new SeatTakenError()

    expect(error).toBeInstanceOf(ConflictError)
    expect(error.kind).toBe('CONFLICT')
    expect(error.name).toBe('SeatTakenError')
  })
})
