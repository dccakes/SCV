import { createEvent, createWedding } from '#tests/db/support/factories'
import { setupTestDb } from '#tests/db/support/test-db'
import { SelfFillRegistrationService } from '~/server/application/self-fill-registration/self-fill-registration.service'
import { SelfFillRepository } from '~/server/domains/self-fill/self-fill.repository'

const db = setupTestDb()
const service = new SelfFillRegistrationService(db, new SelfFillRepository(db))

const TOKEN = 'a'.repeat(32)
const donkey = { firstName: 'Donkey', lastName: 'Donkeyson', email: 'donkey@swamp.wed' }

const createWeddingWithLink = async () => {
  const wedding = await createWedding(db)
  await db.wedding.update({
    where: { id: wedding.id },
    data: { selfFillToken: TOKEN, selfFillTokenGeneratedAt: new Date() },
  })
  return wedding
}

describe('SelfFillRegistrationService', () => {
  it('should save the guest, their household and an invitation to every event', async () => {
    const wedding = await createWeddingWithLink()
    const ceremony = await createEvent(db, wedding.id)
    const brunch = await createEvent(db, wedding.id)

    const { guestId, householdId } = await service.registerGuest(TOKEN, donkey)

    const guest = await db.guest.findUniqueOrThrow({
      where: { id: guestId },
      include: { invitations: true },
    })
    expect(guest).toMatchObject({ ...donkey, householdId, weddingId: wedding.id })
    expect(guest.invitations.map(({ eventId }) => eventId).sort()).toEqual(
      [ceremony.id, brunch.id].sort()
    )
  })

  it('should leave nothing behind when simultaneous sign-ups with one email are refused', async () => {
    const wedding = await createWeddingWithLink()
    await createEvent(db, wedding.id)

    const results = await Promise.allSettled(
      Array.from({ length: 3 }, () => service.registerGuest(TOKEN, donkey))
    )

    const refused = results.filter((result) => result.status === 'rejected')
    expect(refused).toHaveLength(2)
    for (const { reason } of refused) expect(reason).toMatchObject({ code: 'CONFLICT' })
    expect(await db.guest.count()).toBe(1)
    expect(await db.household.count()).toBe(1)
  })
})
