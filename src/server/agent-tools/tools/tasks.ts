import { TaskCategory } from '@prisma/client'
import { z } from 'zod'

import { type AgentToolContext, defineAgentTool } from '~/server/agent-tools/define-tool'
import {
  allowDuplicate,
  assertHasChanges,
  duplicateError,
  id,
  includesText,
  isoDate,
  sameText,
  toDateString,
} from '~/server/agent-tools/tools/shared'
import { eventInsightsService } from '~/server/application/event-insights'
import { type Task, taskService } from '~/server/domains/task'
import { vendorService } from '~/server/domains/vendor'
import { selectWeddingEvent } from '~/server/shared/wedding-event.rules'

const LIST_LIMIT = 100
const MS_PER_MONTH = 30.44 * 24 * 60 * 60 * 1000

const category = z.enum(TaskCategory)
const title = z.string().trim().min(1).max(200)
const longText = z.string().trim().max(5000).nullable().optional()
const monthsBeforeWedding = z
  .number()
  .int()
  .min(0)
  .max(60)
  .optional()
  .describe('Checklist group. Leave out to work it out from the due date')

export const toTaskSummary = (task: Task) => ({
  taskId: task.id,
  title: task.title,
  category: task.category,
  dueDate: toDateString(task.dueDate),
  monthsBeforeWedding: task.monthsBeforeWedding,
  completed: task.completed,
  completedOn: toDateString(task.completedAt),
  eventId: task.eventId,
  vendorId: task.vendorId,
  description: task.description,
  notes: task.notes,
})

/** Whole months from the due date (or now) to the wedding, never negative. */
const monthsUntil = (weddingDate: Date | null | undefined, dueDate?: string | null): number => {
  if (!weddingDate) return 0
  const due = dueDate ? new Date(dueDate) : new Date()
  return Math.max(0, Math.round((weddingDate.getTime() - due.getTime()) / MS_PER_MONTH))
}

const assertVendor = async (
  { authz, weddingId }: AgentToolContext,
  vendorId: string | null | undefined
): Promise<void> => {
  if (vendorId) await vendorService.getVendorWithQuotes(authz, vendorId, weddingId)
}

export const taskTools = [
  defineAgentTool({
    name: 'list_tasks',
    title: 'List tasks',
    description:
      'List checklist tasks. With no filters it returns only the six most urgent open tasks plus the number still open. Add a filter to see everything that matches: for overdue tasks use status open with dueBefore set to today.',
    access: 'read',
    permissions: { wedding: ['read'] },
    input: z.strictObject({
      status: z.enum(['open', 'completed', 'all']).optional().describe('Defaults to open'),
      query: z.string().trim().max(100).optional().describe('Words in the title or notes'),
      category: category.optional(),
      eventId: id.optional(),
      dueBefore: isoDate.optional().describe('YYYY-MM-DD, not included'),
    }),
    run: async ({ authz, weddingId }, { status, query, dueBefore, ...filters }) => {
      const filtered = [status, query, dueBefore, ...Object.values(filters)].some(Boolean)
      if (!filtered) {
        const queue = await taskService.getPriorityQueue(authz, weddingId)
        return { total: queue.totalActive, tasks: queue.tasks.map(toTaskSummary) }
      }

      const found = await taskService.listTasks(authz, weddingId, {
        ...filters,
        completed: status === 'all' ? undefined : status === 'completed',
      })
      const tasks = found.filter((task) => {
        const dueDate = toDateString(task.dueDate)
        const isDue = !dueBefore || (dueDate !== null && dueDate < dueBefore)
        return isDue && includesText([task.title, task.description, task.notes], query)
      })
      return { total: tasks.length, tasks: tasks.slice(0, LIST_LIMIT).map(toTaskSummary) }
    },
  }),

  defineAgentTool({
    name: 'create_task',
    title: 'Create task',
    description:
      'Add a task to the checklist. This does not send a reminder. Every task belongs to an event: without eventId it goes to the first event, and the result says which.',
    access: 'write',
    permissions: { wedding: ['read', 'update'], event: ['read'] },
    input: z.strictObject({
      title,
      category,
      dueDate: isoDate.optional().describe('YYYY-MM-DD'),
      monthsBeforeWedding,
      eventId: id.optional(),
      vendorId: id.optional().describe('Vendor this is about, from list_vendors'),
      description: longText,
      notes: longText,
      allowDuplicate,
    }),
    run: async (ctx, { allowDuplicate: allowed, ...input }) => {
      const { authz, weddingId } = ctx
      const [events, openTasks] = await Promise.all([
        eventInsightsService.listEvents(authz, weddingId),
        taskService.listTasks(authz, weddingId, { completed: false }),
        assertVendor(ctx, input.vendorId),
      ])
      const match = openTasks.find((task) => sameText(task.title, input.title))
      if (match && !allowed) {
        throw duplicateError(`An open task with this title exists (task ${match.id})`)
      }

      const task = await taskService.createTask(authz, weddingId, {
        ...input,
        monthsBeforeWedding:
          input.monthsBeforeWedding ?? monthsUntil(selectWeddingEvent(events)?.date, input.dueDate),
      })
      return {
        ...toTaskSummary(task),
        eventName: events.find((event) => event.id === task.eventId)?.name ?? null,
      }
    },
    auditChanges: ({ taskId }) => ({ taskId }),
  }),

  defineAgentTool({
    name: 'update_task',
    title: 'Update task',
    description:
      'Change a task, mark it done or reopen it. Only the fields given change, and null clears an optional field.',
    access: 'write',
    idempotent: true,
    permissions: { wedding: ['update'] },
    input: z.strictObject({
      taskId: id,
      completed: z.boolean().optional().describe('true marks it done, false reopens it'),
      title: title.optional(),
      category: category.optional(),
      dueDate: isoDate.nullable().optional().describe('YYYY-MM-DD'),
      monthsBeforeWedding: monthsBeforeWedding.describe('Checklist group'),
      eventId: id.optional(),
      vendorId: id.nullable().optional(),
      description: longText,
      notes: longText,
    }),
    run: async (ctx, input) => {
      const { taskId: _, ...changes } = input
      assertHasChanges(changes)
      await assertVendor(ctx, input.vendorId)
      return toTaskSummary(await taskService.updateTask(ctx.authz, ctx.weddingId, input))
    },
  }),
]
