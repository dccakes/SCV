import { createGuest, createWedding } from '#tests/db/support/factories'
import { setupTestDb } from '#tests/db/support/test-db'
import { GuestRepository } from '~/server/domains/guest/guest.repository'

const db = setupTestDb()
const repository = new GuestRepository(db)

describe('GuestRepository', () => {
  describe('countByIdsInWedding', () => {
    it('should count only guests that belong to the wedding', async () => {
      const ours = await createWedding(db)
      const theirs = await createWedding(db)
      const ourGuest = await createGuest(db, ours.id)
      const theirGuest = await createGuest(db, theirs.id)

      const count = await repository.countByIdsInWedding(ours.id, [ourGuest.id, theirGuest.id])

      expect(count).toBe(1)
    })
  })
})
