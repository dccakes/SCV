import { NotFoundError } from '~/server/shared/domain-error'

/** A tag was deleted, or it belongs to another wedding. Callers should not be told which. */
export class GuestTagsNotFoundError extends NotFoundError {
  constructor() {
    super('One or more tags no longer exist. Refresh and try again.')
  }
}
