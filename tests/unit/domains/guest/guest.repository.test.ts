import { Prisma } from '@prisma/client'

import { GuestRepository } from '~/server/domains/guest/guest.repository'
import { ConflictError } from '~/server/shared/domain-error'

const uniqueViolation = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
  code: 'P2002',
  clientVersion: 'test',
})

describe('GuestRepository', () => {
  const guest = {
    create: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    updateMany: jest.fn(),
  }
  const repository = new GuestRepository({ guest } as never)

  describe('create', () => {
    const newGuest = {
      firstName: 'Ada',
      lastName: 'Lovelace',
      householdId: 'household-1',
      weddingId: 'wedding-1',
    }

    it('reports a duplicate guest as a conflict and keeps the cause', async () => {
      guest.create.mockRejectedValue(uniqueViolation)

      const error = await repository.create(newGuest).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(ConflictError)
      expect(error).toHaveProperty('cause', uniqueViolation)
    })

    it('passes other failures through unchanged', async () => {
      const failure = new Error('connection lost')
      guest.create.mockRejectedValue(failure)

      await expect(repository.create(newGuest)).rejects.toBe(failure)
    })
  })

  describe('findIdsByWeddingId', () => {
    beforeEach(() => guest.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]))

    it('lists every guest id in the wedding', async () => {
      await expect(repository.findIdsByWeddingId('wedding-1')).resolves.toEqual([1, 2])
      expect(guest.findMany).toHaveBeenCalledWith({
        where: { weddingId: 'wedding-1' },
        select: { id: true },
      })
    })

    it('can leave out tag-alongs', async () => {
      await repository.findIdsByWeddingId('wedding-1', { excludeTagAlongs: true })

      expect(guest.findMany).toHaveBeenCalledWith({
        where: { weddingId: 'wedding-1', isTagAlong: false },
        select: { id: true },
      })
    })
  })

  it('finds only the tag-alongs who have no invitation to the event yet', async () => {
    guest.findMany.mockResolvedValue([{ id: 3 }])

    await expect(repository.findUninvitedTagAlongIds('wedding-1', 'event-1')).resolves.toEqual([3])
    expect(guest.findMany).toHaveBeenCalledWith({
      where: {
        weddingId: 'wedding-1',
        isTagAlong: true,
        invitations: { none: { eventId: 'event-1' } },
      },
      select: { id: true },
    })
  })

  describe('isAnyEmailTaken', () => {
    it.each([
      [{ id: 9 }, true],
      [null, false],
    ])('checks the wedding, ignoring the guests being edited', async (found, expected) => {
      guest.findFirst.mockResolvedValue(found)

      await expect(repository.isAnyEmailTaken('wedding-1', ['a@b.co'], [1])).resolves.toBe(expected)
      expect(guest.findFirst).toHaveBeenCalledWith({
        where: { weddingId: 'wedding-1', email: { in: ['a@b.co'] }, id: { notIn: [1] } },
        select: { id: true },
      })
    })
  })

  describe('updateContactInHousehold', () => {
    const scope = { householdId: 'household-1', weddingId: 'wedding-1' }
    const contact = { firstName: 'Ada', lastName: 'Lovelace', email: 'a@b.co', phone: null }

    it.each([
      [1, true],
      [0, false],
    ])('reports whether a guest in scope was updated (%i rows)', async (count, expected) => {
      guest.updateMany.mockResolvedValue({ count })

      await expect(repository.updateContactInHousehold(1, scope, contact)).resolves.toBe(expected)
      expect(guest.updateMany).toHaveBeenCalledWith({ where: { id: 1, ...scope }, data: contact })
    })

    it('reports a duplicate email as a conflict', async () => {
      guest.updateMany.mockRejectedValue(uniqueViolation)

      await expect(repository.updateContactInHousehold(1, scope, contact)).rejects.toBeInstanceOf(
        ConflictError
      )
    })
  })
})
