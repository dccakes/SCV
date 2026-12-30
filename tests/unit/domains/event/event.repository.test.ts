jest.mock('~/server/infrastructure/database/client')

import { EventRepository } from '~/server/domains/event/event.repository'
import { db } from '~/server/infrastructure/database/client'

describe('EventRepository wedding event order', () => {
  it.each([
    'findByWeddingId',
    'findByWeddingIdWithQuestions',
    'findByWeddingIdWithStats',
  ] as const)('%s breaks creation timestamp ties by event ID', async (method) => {
    jest.mocked(db.event.findMany).mockResolvedValueOnce([])
    const repository = new EventRepository(db)

    await repository[method]('wedding-1')

    expect(db.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })
    )
  })
})
