import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { defineAgentTool } from '~/server/agent-tools/define-tool'
import { id, toDateString, today } from '~/server/agent-tools/tools/shared'
import { toTaskSummary } from '~/server/agent-tools/tools/tasks'
import { eventInsightsService } from '~/server/application/event-insights'
import { type BudgetExpense, budgetService } from '~/server/domains/budget'
import { type MilestoneWithEffectiveStatus, milestoneService } from '~/server/domains/milestone'
import { taskService } from '~/server/domains/task'
import { weddingService } from '~/server/domains/wedding'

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

const toExpenseSummary = (expense: BudgetExpense) => ({
  expenseId: expense.id,
  description: expense.description,
  estimatedAmount: expense.estimatedAmount,
  paidAmount: expense.amount,
  dueOn: toDateString(expense.dueAt),
  paidOn: toDateString(expense.paidAt),
  isDeposit: expense.isDeposit,
  isRefundable: expense.isRefundable,
  refundedOn: toDateString(expense.refundedAt),
  notes: expense.notes,
})

export const planningTools = [
  defineAgentTool({
    name: 'get_wedding_overview',
    title: 'Get wedding overview',
    description:
      "Start here for general questions. Returns today's date, the couple, each event with its ID and RSVP counts, the most urgent tasks, milestones and budget totals.",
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
      if (!wedding) throw new TRPCError({ code: 'NOT_FOUND', message: 'Wedding not found' })

      return {
        today: today(),
        couple: [
          `${wedding.brideFirstName} ${wedding.brideLastName}`,
          `${wedding.groomFirstName} ${wedding.groomLastName}`,
        ],
        events: events.map((event) => ({
          eventId: event.id,
          name: event.name,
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
    name: 'get_budget',
    title: 'Get budget',
    description:
      'Get the full budget: target, currency, and each category with its expenses and totals. paidAmount is money already spent and estimatedAmount is what a line is expected to cost.',
    access: 'read',
    permissions: { budget: ['read'] },
    input: z.strictObject({}),
    run: async ({ authz, weddingId }) => {
      const { targetTotal, currency, summary, categories } = await budgetService.getOverview(
        authz,
        weddingId
      )
      return {
        targetTotal,
        currency,
        summary,
        categories: categories.map((category) => ({
          categoryId: category.id,
          name: category.name,
          totals: category.totals,
          expenses: category.expenses.map(toExpenseSummary),
        })),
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
      if (!current) throw new TRPCError({ code: 'NOT_FOUND', message: 'Milestone not found' })
      if (current.userOverrideStatus === 'dismissed') {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'The couple dismissed this milestone. They can restore it in the app',
        })
      }
      const updated = completed
        ? await milestoneService.attestMilestone(authz, milestoneId, weddingId)
        : await milestoneService.clearOverride(authz, milestoneId, weddingId)
      return toMilestoneSummary(updated)
    },
    auditChanges: ({ status }) => ({ status }),
  }),
]
