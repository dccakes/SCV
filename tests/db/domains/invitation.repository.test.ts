import { createEvent, createInvitedGuest, createWedding } from '#tests/db/support/factories'
import { setupTestDb } from '#tests/db/support/test-db'
import { InvitationRepository } from '~/server/domains/invitation/invitation.repository'

const db = setupTestDb()
const repository = new InvitationRepository(db)

describe('InvitationRepository', () => {
  describe('countByWeddingAndGuestEventPairs', () => {
    it('should count only invitations that belong to the wedding', async () => {
      const ours = await createWedding(db)
      const theirs = await createWedding(db)
      const ourEvent = await createEvent(db, ours.id)
      const theirEvent = await createEvent(db, theirs.id)
      const { guest: ourGuest } = await createInvitedGuest(db, ourEvent)
      const { guest: theirGuest } = await createInvitedGuest(db, theirEvent)

      const count = await repository.countByWeddingAndGuestEventPairs(ours.id, [
        { guestId: ourGuest.id, eventId: ourEvent.id },
        { guestId: theirGuest.id, eventId: theirEvent.id },
      ])

      expect(count).toBe(1)
    })

    it('should not count a guest and event that are not paired by an invitation', async () => {
      const wedding = await createWedding(db)
      const ceremony = await createEvent(db, wedding.id)
      const brunch = await createEvent(db, wedding.id)
      const { guest } = await createInvitedGuest(db, ceremony)

      const count = await repository.countByWeddingAndGuestEventPairs(wedding.id, [
        { guestId: guest.id, eventId: brunch.id },
      ])

      expect(count).toBe(0)
    })
  })

  describe('update', () => {
    it("should save the guest's answer without changing anyone else's", async () => {
      const wedding = await createWedding(db)
      const event = await createEvent(db, wedding.id)
      const { guest } = await createInvitedGuest(db, event)
      const { guest: other } = await createInvitedGuest(db, event)
      const submittedAt = new Date('2026-05-01T12:00:00.000Z')

      await repository.update(guest.id, event.id, { rsvp: 'Attending', submittedAt })

      expect(await repository.findById(guest.id, event.id)).toMatchObject({
        rsvp: 'Attending',
        submittedAt,
      })
      expect(await repository.findById(other.id, event.id)).toMatchObject({
        rsvp: 'Invited',
        submittedAt: null,
      })
    })
  })
})
