jest.mock('~/server/infrastructure/database', () => ({ db: { $transaction: jest.fn() } }))

import { db } from '~/server/infrastructure/database'
import { runInTransaction } from '~/server/infrastructure/transaction'

const mockTransaction = db.$transaction as unknown as jest.Mock

describe('runInTransaction', () => {
  const tx = { __tx: true }

  beforeEach(() => {
    mockTransaction.mockImplementation((work: (handle: unknown) => unknown) => work(tx))
  })

  it('runs the work with the transaction handle and returns its result', async () => {
    const work = jest.fn().mockResolvedValue('saved')

    await expect(runInTransaction(work)).resolves.toBe('saved')
    expect(work).toHaveBeenCalledWith(tx)
  })

  it('passes isolation level and timeout through to Prisma', async () => {
    const options = { isolationLevel: 'RepeatableRead', timeout: 10_000 } as const

    await runInTransaction(async () => undefined, options)

    expect(mockTransaction).toHaveBeenCalledWith(expect.any(Function), options)
  })

  it('rejects with the original error so callers can handle it after the rollback', async () => {
    const failure = new Error('boom')

    await expect(runInTransaction(() => Promise.reject(failure))).rejects.toBe(failure)
  })
})
