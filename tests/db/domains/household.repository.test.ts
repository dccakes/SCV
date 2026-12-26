import {
  createEvent,
  createHousehold,
  createInvitedGuest,
  createWedding,
} from '#tests/db/support/factories'
import { setupTestDb } from '#tests/db/support/test-db'
import { HouseholdRepository } from '~/server/domains/household/household.repository'

const db = setupTestDb()
const repository = new HouseholdRepository(db)

describe('HouseholdRepository', () => {
  describe('countByIdsInWedding', () => {
    it('should count only households that belong to the wedding', async () => {
      const ours = await createWedding(db)
      const theirs = await createWedding(db)
      const ourHousehold = await createHousehold(db, ours.id)
      const theirHousehold = await createHousehold(db, theirs.id)

      const count = await repository.countByIdsInWedding(ours.id, [
        ourHousehold.id,
        theirHousehold.id,
      ])

      expect(count).toBe(1)
    })
  })

  describe('searchPublicByName', () => {
    it("should find the guest in this wedding but not another wedding's guest of the same name", async () => {
      const ours = await createWedding(db)
      const theirs = await createWedding(db)
      const { guest } = await createInvitedGuest(db, await createEvent(db, ours.id))
      await createInvitedGuest(db, await createEvent(db, theirs.id))

      const households = await repository.searchPublicByName('donkey donkeyson', ours.id)

      expect(households.map(({ id }) => id)).toEqual([guest.householdId])
    })

    it.each([
      'Donkey',
      'Donkeyson',
      'a',
      '%',
      '% %',
      '_ _',
      '',
    ])('should reveal nobody for "%s", which is not a first and last name', async (searchText) => {
      const wedding = await createWedding(db)
      await createInvitedGuest(db, await createEvent(db, wedding.id))

      expect(await repository.searchPublicByName(searchText, wedding.id)).toEqual([])
    })

    it('should not reveal a guest who has not been invited to anything', async () => {
      const wedding = await createWedding(db)
      await createInvitedGuest(db, await createEvent(db, wedding.id), 'Not Invited')

      expect(await repository.searchPublicByName('Donkey Donkeyson', wedding.id)).toEqual([])
    })
  })
})
