/**
 * Transactions - Infrastructure Layer
 *
 * Lets an application service run work atomically without knowing about Prisma. The service is
 * given `runInTransaction` by its composition root (index.ts) and builds repositories from the
 * handle it receives:
 *
 *   await this.runInTransaction(async (tx) => {
 *     const guestRepo = new GuestRepository(tx)
 *     ...
 *   })
 *
 * Only work done through repositories built from `tx` is part of the transaction. Repositories
 * held by the service use the regular connection, and their writes survive a rollback.
 */

import type { Prisma } from '@prisma/client'

import { db } from '~/server/infrastructure/database'

/**
 * Opaque to services: pass it on, never query it. Raw queries belong in a repository.
 */
export type TransactionHandle = Prisma.TransactionClient

export type TransactionOptions = {
  isolationLevel?: Prisma.TransactionIsolationLevel
  /** Max time (ms) to wait for a connection. */
  maxWait?: number
  /** Max time (ms) the transaction may run before it is rolled back. */
  timeout?: number
}

export type RunInTransaction = <T>(
  work: (tx: TransactionHandle) => Promise<T>,
  options?: TransactionOptions
) => Promise<T>

export const runInTransaction: RunInTransaction = (work, options) => db.$transaction(work, options)
