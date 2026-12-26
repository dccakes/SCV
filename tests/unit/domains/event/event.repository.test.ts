import { EventRepository } from '~/server/domains/event/event.repository'

describe('EventRepository', () => {
  const event = { findMany: jest.fn(), update: jest.fn() }
  const repository = new EventRepository({ event } as never)

  it('lists the ids of every event in a wedding', async () => {
    event.findMany.mockResolvedValue([{ id: 'event-1' }, { id: 'event-2' }])

    await expect(repository.findIdsByWeddingId('wedding-1')).resolves.toEqual([
      'event-1',
      'event-2',
    ])
    expect(event.findMany).toHaveBeenCalledWith({
      where: { weddingId: 'wedding-1' },
      select: { id: true },
    })
  })

  it('saves the RSVP collection setting when updating an event', async () => {
    await repository.update('event-1', { name: 'Ceremony', collectRsvp: true })

    expect(event.update).toHaveBeenCalledWith({
      where: { id: 'event-1' },
      data: expect.objectContaining({ name: 'Ceremony', collectRsvp: true }),
    })
  })
})
