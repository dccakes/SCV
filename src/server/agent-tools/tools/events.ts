import { z } from 'zod'

import { defineAgentTool } from '~/server/agent-tools/define-tool'
import {
  allowDuplicate,
  assertHasChanges,
  assertNotPast,
  clockTime,
  duplicateError,
  id,
  isoDate,
  sameText,
  toDateString,
} from '~/server/agent-tools/tools/shared'
import { eventInsightsService } from '~/server/application/event-insights'
import { eventManagementService } from '~/server/application/event-management'
import type { Event } from '~/server/domains/event'
import { selectWeddingEvent } from '~/server/shared/wedding-event.rules'

const name = z.string().trim().min(1).max(50)
const text = (max: number) => z.string().trim().max(max)

export const toEventDetails = (event: Event) => ({
  eventId: event.id,
  name: event.name,
  date: toDateString(event.date),
  startTime: event.startTime,
  endTime: event.endTime,
  venue: event.venue,
  attire: event.attire,
  description: event.description,
  collectRsvp: event.collectRsvp,
  allowTagAlongs: event.allowTagAlongs,
})

export const eventTools = [
  defineAgentTool({
    name: 'list_events',
    title: 'List events',
    description:
      'List every wedding event (ceremony, reception, rehearsal and so on) with its details, ID and RSVP counts. The website, save the date and invitations take the wedding date and place from the one marked isMainEvent. If none is marked, the couple can choose one in Settings. "invited" counts people still to reply.',
    access: 'read',
    permissions: { event: ['read'], rsvp: ['read_responses'] },
    input: z.strictObject({}),
    run: async ({ authz, weddingId }) => {
      const events = await eventInsightsService.listEventsWithStats(authz, weddingId)
      const mainEvent = selectWeddingEvent(events)
      return {
        events: events.map((event) => ({
          ...toEventDetails(event),
          isMainEvent: event.id === mainEvent?.id,
          rsvpCounts: event.guestResponses,
          estimatedAttendance: event.estimatedAttendance,
        })),
      }
    },
  }),

  defineAgentTool({
    name: 'create_event',
    title: 'Create event',
    description:
      'Add an event to the wedding. Nobody is invited at first: every guest starts as Not Invited, so follow up with set_rsvps to invite people.',
    access: 'write',
    permissions: { event: ['create', 'read'] },
    input: z.strictObject({
      name,
      date: isoDate.optional().describe('YYYY-MM-DD'),
      startTime: clockTime.optional().describe('24 hour HH:MM, local to the venue'),
      endTime: clockTime.optional().describe('24 hour HH:MM, local to the venue'),
      venue: text(200).optional(),
      attire: text(200).optional().describe('Dress code'),
      description: text(2000).optional().describe('Guests may see this on the wedding website'),
      collectRsvp: z.boolean().default(false).describe('Let guests reply on the website'),
      allowTagAlongs: z.boolean().default(false).describe('Whether plus-ones can attend'),
      allowDuplicate,
    }),
    run: async ({ authz, weddingId }, { name: eventName, allowDuplicate: allowed, ...details }) => {
      assertNotPast(details.date)
      if (!allowed) {
        const events = await eventInsightsService.listEvents(authz, weddingId)
        const match = events.find(
          (event) =>
            sameText(event.name, eventName) && toDateString(event.date) === (details.date ?? null)
        )
        if (match) throw duplicateError(`${match.name} already exists (event ${match.id})`)
      }
      const event = await eventManagementService.createEvent(authz, weddingId, {
        eventName,
        ...details,
      })
      return toEventDetails(event)
    },
    auditChanges: ({ eventId }) => ({ eventId }),
  }),

  defineAgentTool({
    name: 'update_event',
    title: 'Update event',
    description:
      'Change details of an event. Only the fields given change, and null clears an optional field. Guests may see these details on the wedding website. Changing the date or venue of the main event (isMainEvent in list_events) changes the wedding date and place shown to guests. Renaming an event can change which one is the main event. Guests are not notified.',
    access: 'write',
    idempotent: true,
    permissions: { event: ['read', 'update'] },
    input: z.strictObject({
      eventId: id,
      name: name.optional(),
      date: isoDate.nullable().optional().describe('YYYY-MM-DD'),
      startTime: clockTime.nullable().optional().describe('24 hour HH:MM'),
      endTime: clockTime.nullable().optional().describe('24 hour HH:MM'),
      venue: text(200).nullable().optional(),
      attire: text(200).nullable().optional().describe('Dress code'),
      description: text(2000).nullable().optional(),
      collectRsvp: z.boolean().optional().describe('Let guests reply on the website'),
      allowTagAlongs: z.boolean().optional().describe('Whether plus-ones can attend'),
    }),
    run: async ({ authz, weddingId }, input) => {
      const { eventId, ...changes } = input
      assertHasChanges(changes)
      if (changes.date) {
        const events = await eventInsightsService.listEvents(authz, weddingId)
        const current = events.find((event) => event.id === eventId)
        if (toDateString(current?.date) !== changes.date) assertNotPast(changes.date)
      }
      return toEventDetails(await eventManagementService.patchEvent(authz, weddingId, input))
    },
  }),
]
