import { createEvent, createInvitedGuest, createWedding } from '#tests/db/support/factories'
import { setupTestDb } from '#tests/db/support/test-db'
import { SeatingRepository } from '~/server/domains/seating/seating.repository'

const db = setupTestDb()
const repository = new SeatingRepository(db)

describe('SeatingRepository', () => {
  describe('withLockedTable', () => {
    it('should let only one of two simultaneous requests take the last seat', async () => {
      const wedding = await createWedding(db)
      const event = await createEvent(db, wedding.id)
      const { guest: first } = await createInvitedGuest(db, event)
      const { guest: second } = await createInvitedGuest(db, event)
      const table = await db.seatingTable.create({
        data: { weddingId: wedding.id, eventId: event.id, name: 'Swamp', capacity: 1 },
      })

      const seatIfRoom = (guestId: number) =>
        repository.withLockedTable(table, async (lock) => {
          const seated = await lock.seatedGuestIds()
          // Holds the gap between the check and the write open, so a missing lock always shows.
          await new Promise((resolve) => setTimeout(resolve, 100))
          if (seated.length >= lock.table.capacity) return false
          await lock.replaceAssignments([guestId])
          return true
        })
      const results = await Promise.all([seatIfRoom(first.id), seatIfRoom(second.id)])

      expect(results.filter(Boolean)).toHaveLength(1)
      expect(await db.seatAssignment.count({ where: { tableId: table.id } })).toBe(1)
    })

    it('should free the seat of a guest who has since declined', async () => {
      const wedding = await createWedding(db)
      const event = await createEvent(db, wedding.id)
      const { guest } = await createInvitedGuest(db, event, 'Declined')
      const table = await db.seatingTable.create({
        data: { weddingId: wedding.id, eventId: event.id, name: 'Swamp', capacity: 1 },
      })
      await db.seatAssignment.create({
        data: { eventId: event.id, tableId: table.id, guestId: guest.id },
      })

      const seated = await repository.withLockedTable(table, (lock) => lock.seatedGuestIds())

      expect(seated).toEqual([])
    })
  })
})
