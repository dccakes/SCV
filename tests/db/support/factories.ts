import type { Event, Guest, Household, Invitation, PrismaClient, Wedding } from '@prisma/client'

export const createWedding = (db: PrismaClient): Promise<Wedding> =>
  db.wedding.create({
    data: {
      groomFirstName: 'Shrek',
      groomLastName: 'Ogre',
      brideFirstName: 'Fiona',
      brideLastName: 'Far Far Away',
    },
  })

export const createEvent = (db: PrismaClient, weddingId: string): Promise<Event> =>
  db.event.create({ data: { weddingId, name: 'Ceremony', collectRsvp: true } })

export const createHousehold = (db: PrismaClient, weddingId: string): Promise<Household> =>
  db.household.create({ data: { weddingId } })

/** Creates the guest in a household of their own. */
export const createGuest = async (db: PrismaClient, weddingId: string): Promise<Guest> => {
  const household = await createHousehold(db, weddingId)
  return db.guest.create({
    data: { weddingId, householdId: household.id, firstName: 'Donkey', lastName: 'Donkeyson' },
  })
}

/** Creates a guest and invites them to the event. */
export const createInvitedGuest = async (
  db: PrismaClient,
  event: Pick<Event, 'id' | 'weddingId'>,
  rsvp = 'Invited'
): Promise<{ guest: Guest; invitation: Invitation }> => {
  const guest = await createGuest(db, event.weddingId)
  const invitation = await db.invitation.create({
    data: { weddingId: event.weddingId, eventId: event.id, guestId: guest.id, rsvp },
  })
  return { guest, invitation }
}
