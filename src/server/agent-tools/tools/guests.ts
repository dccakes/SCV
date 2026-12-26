import { GuestAgeGroup } from '@prisma/client'
import { z } from 'zod'

import { defineAgentTool } from '~/server/agent-tools/define-tool'
import {
  allowDuplicate,
  assertHasChanges,
  email,
  guestId,
  id,
  isoDate,
  phone,
  rsvpStatus,
} from '~/server/agent-tools/tools/shared'
import { guestOperationsService } from '~/server/application/guest-operations'
import { communicationLogService } from '~/server/domains/communication-log'
import { questionService } from '~/server/domains/question'

const TIMELINE_LIMIT = 30

const ageGroup = z.enum(GuestAgeGroup)
const tagName = z.string().trim().min(1).max(20)
const householdId = id.describe('From find_guests')
const eventIds = z.array(id).max(50)

const addressText = z.string().trim().max(200).nullable().optional()
const addressFields = {
  address1: addressText.describe('Street address'),
  address2: addressText.describe('Apartment, unit or similar'),
  city: addressText,
  state: addressText.describe('State, province or region'),
  zipCode: addressText.describe('Postal code'),
  country: addressText,
}

const newGuest = z.strictObject({
  firstName: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe('For an unnamed plus-one use "Guest of" and the name of the person bringing them'),
  lastName: z.string().trim().max(100).optional(),
  email: email.optional(),
  phone,
  ageGroup: ageGroup.optional().describe('Defaults to ADULT'),
  isTagAlong: z
    .boolean()
    .optional()
    .describe('True for a plus-one. Only events that allow tag-alongs can include them'),
  tags: z.array(tagName).max(10).optional().describe('Names of existing tags'),
})

const inviteToEventIds = eventIds.describe(
  'Events to invite them to, from list_events. Everyone is marked Not Invited to the rest. Use an empty list to invite to nothing yet'
)

export const guestTools = [
  defineAgentTool({
    name: 'find_guests',
    title: 'Find guests',
    description:
      'Search and filter the guest list. Use it to look someone up, answer who is coming, list who has not replied (status Invited means invited and awaiting a reply), or find missing contact details. Filters combine. Returns total matches, guest and household IDs, contact details, tags and RSVPs per event. If several people match a name, ask which one is meant.',
    access: 'read',
    permissions: { guest: ['read'], rsvp: ['read_responses'] },
    input: z
      .strictObject({
        query: z.string().trim().max(100).optional().describe('Words from a name or email'),
        eventId: id.optional().describe('Required with rsvpStatus or invitationSent'),
        rsvpStatus: rsvpStatus.optional().describe('Status for eventId'),
        invitationSent: z
          .boolean()
          .optional()
          .describe('Whether sending the invitation for eventId was recorded'),
        tag: tagName.optional().describe('Exact tag name'),
        ageGroup: ageGroup.optional(),
        missing: z
          .enum(['address', 'email', 'phone'])
          .optional()
          .describe('Only guests without this'),
        limit: z.number().int().min(1).max(200).default(50),
        offset: z
          .number()
          .int()
          .min(0)
          .default(0)
          .describe('Skip this many, to read further pages'),
      })
      .refine(
        (input) => input.eventId || (!input.rsvpStatus && input.invitationSent === undefined),
        {
          message: 'eventId is required with rsvpStatus or invitationSent',
          path: ['eventId'],
        }
      ),
    run: ({ authz, weddingId }, { rsvpStatus: rsvp, ...filters }) =>
      guestOperationsService.searchGuests(authz, weddingId, { ...filters, rsvp }),
  }),

  defineAgentTool({
    name: 'get_household',
    title: 'Get household',
    description:
      'Get one household: address, notes, every guest with their RSVPs, and the recent contact history (invitations sent, replies and logged notes, newest first).',
    access: 'read',
    permissions: { guest: ['read'], rsvp: ['read_responses'] },
    input: z.strictObject({ householdId }),
    run: async ({ authz, weddingId }, input) => {
      const [household, timeline] = await Promise.all([
        guestOperationsService.getHousehold(authz, weddingId, input.householdId),
        communicationLogService.getTimelineForHousehold(authz, weddingId, input.householdId),
      ])
      return {
        ...household,
        contactHistory: timeline
          .slice(0, TIMELINE_LIMIT)
          .map(({ type, message, date }) => ({ type, message, date: date.toISOString() })),
        olderHistoryEntries: Math.max(0, timeline.length - TIMELINE_LIMIT),
      }
    },
  }),

  defineAgentTool({
    name: 'get_rsvp_answers',
    title: 'Get RSVP answers',
    description:
      'Get what guests answered to the RSVP questions, such as meal choices, allergies or song requests, grouped by question. Answers can include health details, so share only what was asked for. Whether a guest is coming is in find_guests: someone who later declined can still have answers here.',
    access: 'read',
    permissions: { rsvp: ['read_responses'] },
    input: z.strictObject({
      eventId: id.optional().describe('Only questions about this event. Leave out for all'),
    }),
    run: async ({ weddingId }, { eventId }) => ({
      questions: await questionService.getAnswersByWedding({ weddingId, eventId }),
    }),
  }),

  defineAgentTool({
    name: 'add_household',
    title: 'Add household',
    description:
      'Add a new household (people who share an address and an invitation) and choose which events they are invited to. The first guest who is not a tag-along becomes the main contact. Refuses names already on the guest list. Does not send anything. To add someone to an existing household use add_guest_to_household.',
    access: 'write',
    permissions: { guest: ['create'] },
    input: z.strictObject({
      guests: z.array(newGuest).min(1).max(20),
      ...addressFields,
      notes: z.string().trim().max(2000).optional().describe('Standing notes about the household'),
      inviteToEventIds,
      allowDuplicate,
    }),
    run: ({ authz, weddingId }, input) =>
      guestOperationsService.addHousehold(authz, weddingId, input),
    auditChanges: ({ householdId: created, guests }) => ({
      householdId: created,
      guestIds: guests.map((guest) => guest.guestId),
    }),
  }),

  defineAgentTool({
    name: 'add_guest_to_household',
    title: 'Add guest to household',
    description:
      'Add one person, such as a partner, child or plus-one, to a household that already exists. Refuses names already on the guest list. Does not send anything.',
    access: 'write',
    permissions: { guest: ['create'] },
    input: z.strictObject({ householdId, guest: newGuest, inviteToEventIds, allowDuplicate }),
    run: ({ authz, weddingId }, input) =>
      guestOperationsService.addGuestToHousehold(authz, weddingId, input),
    auditChanges: (guest) => ({ guestId: guest.guestId, householdId: guest.householdId }),
  }),

  defineAgentTool({
    name: 'update_guest',
    title: 'Update guest',
    description:
      "Change one guest's name, email, phone, age group or tags. Only the fields given change. Addresses belong to the household, so use update_household for those, and set_rsvps for invitations and replies.",
    access: 'write',
    idempotent: true,
    permissions: { guest: ['update'] },
    input: z.strictObject({
      guestId,
      firstName: z.string().trim().min(1).max(100).optional(),
      lastName: z.string().trim().max(100).optional(),
      email: email.nullable().optional().describe('null clears it'),
      phone: phone.describe('With country code, such as +14155550123. null clears it'),
      ageGroup: ageGroup.optional(),
      addTags: z.array(tagName).max(10).optional().describe('Tag names to add'),
      removeTags: z.array(tagName).max(10).optional().describe('Tag names to remove'),
      createMissingTags: z
        .boolean()
        .optional()
        .describe('Create names in addTags that do not exist yet. Otherwise they are refused'),
    }),
    run: ({ authz, weddingId }, input) => {
      const { guestId: _, createMissingTags: __, ...changes } = input
      assertHasChanges(changes)
      return guestOperationsService.updateGuest(authz, weddingId, input)
    },
  }),

  defineAgentTool({
    name: 'update_household',
    title: 'Update household',
    description:
      "Change a household's mailing address or standing notes. Only the fields given change, and null clears a field. New notes replace the old ones. To log a call or message use add_household_note.",
    access: 'write',
    idempotent: true,
    permissions: { guest: ['update'], rsvp: ['read_responses'] },
    input: z.strictObject({
      householdId,
      ...addressFields,
      notes: z.string().trim().max(2000).nullable().optional().describe('Replaces current notes'),
    }),
    run: ({ authz, weddingId }, input) => {
      const { householdId: _, ...changes } = input
      assertHasChanges(changes)
      return guestOperationsService.updateHousehold(authz, weddingId, input)
    },
  }),

  defineAgentTool({
    name: 'set_rsvps',
    title: 'Set invitations and RSVPs',
    description:
      'Invite guests to events, remove invitations, or record replies people gave in person or by phone. Status Invited means invited and awaiting a reply; Not Invited takes them off that event. Handles many guests at once. Guests who already replied Attending or Declined are left alone and returned in keptReplies. Does not send anything.',
    access: 'write',
    idempotent: true,
    permissions: { rsvp: ['edit_response'], guest_invitation: ['create'] },
    input: z.strictObject({
      updates: z
        .array(
          z.strictObject({
            eventId: id,
            status: rsvpStatus,
            guestIds: z.array(guestId).min(1).max(500),
          })
        )
        .min(1)
        .max(20),
      overwriteReplies: z
        .boolean()
        .optional()
        .describe('Set only when the user clearly wants to change a reply that was already given'),
    }),
    run: ({ authz, weddingId }, input) =>
      guestOperationsService.setRsvps(authz, weddingId, input.updates, input.overwriteReplies),
    auditChanges: ({ changed }) => changed,
  }),

  defineAgentTool({
    name: 'mark_invitations_sent',
    title: 'Record invitations as sent',
    description:
      'Record that invitations to an event were sent, for example after posting them. This is record keeping only: it does not send anything. Dates already recorded are kept. Guests who are Not Invited are skipped.',
    access: 'write',
    idempotent: true,
    permissions: { rsvp: ['edit_response'] },
    input: z.strictObject({
      eventId: id,
      householdIds: z.array(id).max(500).optional().describe('Leave out when using allInvited'),
      allInvited: z.boolean().optional().describe('True for every household invited to the event'),
      sentOn: isoDate.optional().describe('YYYY-MM-DD. Defaults to now'),
    }),
    run: ({ authz, weddingId }, input) =>
      guestOperationsService.markInvitationsSent(authz, weddingId, input),
    auditChanges: (result) => result,
  }),

  defineAgentTool({
    name: 'add_household_note',
    title: 'Log household note',
    description:
      "Add a dated entry to a household's contact history, for example after a call or message with them. For lasting facts about the household use the notes field in update_household.",
    access: 'write',
    permissions: { guest: ['update'] },
    input: z.strictObject({ householdId, message: z.string().trim().min(1).max(2000) }),
    run: async ({ authz, weddingId, actor }, input) => {
      const note = await communicationLogService.addNote(
        authz,
        weddingId,
        input.householdId,
        input.message,
        actor.type === 'etta' ? 'etta' : 'couple'
      )
      return { noteId: note.id }
    },
    auditChanges: (result) => result,
  }),
]
