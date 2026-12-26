import { createHousehold, createWedding } from '#tests/db/support/factories'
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
})
