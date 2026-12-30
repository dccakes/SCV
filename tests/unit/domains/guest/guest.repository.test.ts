import { Prisma } from '@prisma/client'

import { GuestRepository } from '~/server/domains/guest/guest.repository'
import { ConflictError } from '~/server/shared/domain-error'

const uniqueViolation = (...fields: string[]) =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    // Shape produced by @prisma/adapter-pg, which quotes mixed-case column names
    meta: { driverAdapterError: { cause: { constraint: { fields } } } },
  })
const emailTaken = uniqueViolation('"weddingId"', 'email')
const EMAIL_TAKEN_MESSAGE = 'Another guest in this wedding already uses this email address'

describe('GuestRepository', () => {
  const guest = {
    create: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
  }
  const repository = new GuestRepository({ guest } as never)

  const contact = { firstName: 'Ada', lastName: 'Lovelace', email: 'a@b.co', phone: null }
  const scope = { householdId: 'household-1', weddingId: 'wedding-1' }

  describe.each([
    ['create', guest.create, () => repository.create({ ...contact, ...scope })],
    ['update', guest.update, () => repository.update(1, contact)],
    ['upsert', guest.upsert, () => repository.upsert(1, { ...contact, ...scope })],
    [
      'updateContactInHousehold',
      guest.updateMany,
      () => repository.updateContactInHousehold(1, scope, contact),
    ],
  ])('%s', (_name, write, save) => {
    it('tells the user the email is taken, keeping the cause', async () => {
      write.mockRejectedValue(emailTaken)

      const error = await save().catch((e: unknown) => e)

      expect(error).toBeInstanceOf(ConflictError)
      expect(error).toMatchObject({ message: EMAIL_TAKEN_MESSAGE, cause: emailTaken })
    })

    it.each([
      ['a duplicate tag', uniqueViolation('"guestId"', '"guestTagId"')],
      ['a lost connection', new Error('connection lost')],
    ])('does not blame the email for %s', async (_reason, failure) => {
      write.mockRejectedValue(failure)

      await expect(save()).rejects.toBe(failure)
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
    it.each([
      [1, true],
      [0, false],
    ])('reports whether a guest in scope was updated (%i rows)', async (count, expected) => {
      guest.updateMany.mockResolvedValue({ count })

      await expect(repository.updateContactInHousehold(1, scope, contact)).resolves.toBe(expected)
      expect(guest.updateMany).toHaveBeenCalledWith({ where: { id: 1, ...scope }, data: contact })
    })
  })
})
