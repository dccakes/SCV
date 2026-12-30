jest.mock('~/server/infrastructure/database/client')

import { Prisma } from '@prisma/client'
import { EventRepository } from '~/server/domains/event/event.repository'
import { db } from '~/server/infrastructure/database/client'

describe('EventRepository wedding event choice', () => {
  it('should report a conflict when another planner chooses a different event at the same time', async () => {
    const repository = new EventRepository(db)
    jest.mocked(db.event.update).mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
      })
    )

    await expect(repository.chooseWeddingEvent('wedding-1', 'evt-2')).rejects.toMatchObject({
      kind: 'CONFLICT',
      message: 'The wedding event changed. Refresh and try again.',
    })
  })

  it('should replace only the active wedding’s selection', async () => {
    const repository = new EventRepository(db)
    await repository.chooseWeddingEvent('wedding-1', 'evt-2')
    expect(db.event.updateMany).toHaveBeenCalledWith({
      where: { weddingId: 'wedding-1', isWeddingEvent: true },
      data: { isWeddingEvent: false },
    })
    expect(db.event.update).toHaveBeenCalledWith({
      where: { weddingId_id: { weddingId: 'wedding-1', id: 'evt-2' } },
      data: { isWeddingEvent: true },
    })
  })
})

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
