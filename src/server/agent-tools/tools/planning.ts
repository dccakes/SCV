import { z } from 'zod'

import { formatCoupleFullNames } from '~/lib/couple-names'
import { defineAgentTool } from '~/server/agent-tools/define-tool'
import { id, toDateString, today } from '~/server/agent-tools/tools/shared'
import { toTaskSummary } from '~/server/agent-tools/tools/tasks'
import { eventInsightsService } from '~/server/application/event-insights'
import { budgetService } from '~/server/domains/budget'
import { type MilestoneWithEffectiveStatus, milestoneService } from '~/server/domains/milestone'
import { taskService } from '~/server/domains/task'
import { weddingService } from '~/server/domains/wedding'
import { ConflictError, NotFoundError } from '~/server/shared/domain-error'
import { selectWeddingEvent } from '~/server/shared/wedding-event.rules'

const toMilestoneSummary = (milestone: MilestoneWithEffectiveStatus) => ({
  milestoneId: milestone.id,
  title: milestone.title,
  category: milestone.category,
  targetDate: toDateString(milestone.targetDate),
  status:
    milestone.userOverrideStatus === 'dismissed'
      ? ('dismissed' as const)
      : milestone.effectiveStatus,
})

export const planningTools = [
  defineAgentTool({
    name: 'get_wedding_overview',
    title: 'Get wedding overview',
    description:
      "Start here for general questions. Returns today's date, the couple, each event with its ID and RSVP counts (isMainEvent marks the one that sets the wedding date), the most urgent tasks, milestones and budget totals.",
    access: 'read',
    permissions: {
      wedding: ['read'],
      event: ['read'],
      rsvp: ['read_responses'],
      budget: ['read'],
    },
    input: z.strictObject({}),
    run: async ({ authz, weddingId }) => {
      const [wedding, events, queue, milestones, budget] = await Promise.all([
        weddingService.getById(weddingId),
        eventInsightsService.listEventsWithStats(authz, weddingId),
        taskService.getPriorityQueue(authz, weddingId),
        milestoneService.getEffectiveMilestones(authz, weddingId),
        budgetService.getOverview(authz, weddingId),
      ])
      if (!wedding) throw new NotFoundError('Wedding not found')
      const mainEvent = selectWeddingEvent(events)

      return {
        today: today(),
        couple: formatCoupleFullNames(wedding),
        events: events.map((event) => ({
          eventId: event.id,
          name: event.name,
          isMainEvent: event.id === mainEvent?.id,
          date: toDateString(event.date),
          rsvpCounts: event.guestResponses,
        })),
        openTaskCount: queue.totalActive,
        mostUrgentTasks: queue.tasks
          .map(toTaskSummary)
          .map(({ taskId, title, dueDate }) => ({ taskId, title, dueDate })),
        milestones: milestones.map(toMilestoneSummary),
        budget: { currency: budget.currency, ...budget.summary },
      }
    },
  }),

  defineAgentTool({
    name: 'set_milestone_complete',
    title: 'Set milestone complete',
    description:
      'Mark a planning milestone done, or undo that. Some milestones complete by themselves: booking a vendor (status SELECTED in update_vendor) completes the matching one. Undoing returns a milestone to that automatic status.',
    access: 'write',
    idempotent: true,
    permissions: { wedding: ['read', 'update'] },
    input: z.strictObject({
      milestoneId: id.describe('From get_wedding_overview'),
      completed: z.boolean(),
    }),
    run: async ({ authz, weddingId }, { milestoneId, completed }) => {
      const milestones = await milestoneService.getEffectiveMilestones(authz, weddingId)
      const current = milestones.find((milestone) => milestone.id === milestoneId)
      if (!current) throw new NotFoundError('Milestone not found')
      if (current.userOverrideStatus === 'dismissed') {
        throw new ConflictError(
          'The couple dismissed this milestone. They can restore it in the app'
        )
      }
      const updated = completed
        ? await milestoneService.attestMilestone(authz, milestoneId, weddingId)
        : await milestoneService.clearOverride(authz, milestoneId, weddingId)
      return toMilestoneSummary(updated)
    },
    auditChanges: ({ status }) => ({ status }),
  }),
]
