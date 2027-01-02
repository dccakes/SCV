import { z } from 'zod'

import { defineAgentTool } from '~/server/agent-tools/define-tool'
import {
  allowDuplicate,
  assertHasChanges,
  duplicateError,
  id,
  isoDate,
  sameText,
  toDateString,
} from '~/server/agent-tools/tools/shared'
import {
  type BudgetCategoryWithExpenses,
  type BudgetExpense,
  budgetService,
  createCategorySchema,
  createExpenseSchema,
  setCurrencySchema,
  setTargetSchema,
} from '~/server/domains/budget'

const categoryId = id.describe('From get_budget')
const expenseFields = createExpenseSchema.shape
const optionalDate = isoDate.nullable().optional()

const estimatedAmount = expenseFields.estimatedAmount.describe('What this is expected to cost')
const paidAmount = expenseFields.amount.describe('Total paid so far, not one instalment')
const plannedAmount = createCategorySchema.shape.plannedAmount.describe(
  'How much of the budget is set aside for this category'
)
const expenseDetails = {
  estimatedAmount,
  paidAmount,
  dueOn: optionalDate.describe('YYYY-MM-DD the payment is due'),
  paidOn: optionalDate.describe('YYYY-MM-DD it was paid'),
  isDeposit: z.boolean().optional(),
  isRefundable: z.boolean().optional().describe('True if the money comes back after the event'),
  refundedOn: optionalDate.describe('YYYY-MM-DD it was returned'),
  notes: expenseFields.notes,
}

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

const toCategorySummary = ({ id: category, name, totals }: BudgetCategoryWithExpenses) => ({
  categoryId: category,
  name,
  totals,
})

const toDate = (value: string | null | undefined): Date | null | undefined =>
  value ? new Date(value) : (value as null | undefined)

export const budgetTools = [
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
    name: 'update_budget',
    title: 'Update budget',
    description:
      'Set the overall budget target or the currency. Changing the currency only relabels every amount, it does not convert them. Returns the previous values.',
    access: 'write',
    idempotent: true,
    permissions: { budget: ['read', 'update'] },
    input: z.strictObject({
      targetTotal: setTargetSchema.shape.targetTotal
        .optional()
        .describe('Target for the whole wedding'),
      currency: setCurrencySchema.shape.currency.optional().describe('Code such as USD or EUR'),
    }),
    run: async ({ authz, weddingId }, input) => {
      assertHasChanges(input)
      const before = await budgetService.getOverview(authz, weddingId)
      const previous = { targetTotal: before.targetTotal, currency: before.currency }
      if (input.targetTotal !== undefined) {
        await budgetService.setTarget(authz, weddingId, input.targetTotal)
      }
      if (input.currency !== undefined) {
        await budgetService.setCurrency(authz, weddingId, input.currency)
      }
      return {
        targetTotal: input.targetTotal ?? previous.targetTotal,
        currency: input.currency ?? previous.currency,
        previous,
      }
    },
    auditChanges: (result) => result,
  }),

  defineAgentTool({
    name: 'add_budget_category',
    title: 'Add budget category',
    description: 'Add a category to the budget, such as Flowers or Music.',
    access: 'write',
    permissions: { budget: ['read', 'create'] },
    input: z.strictObject({
      name: createCategorySchema.shape.name,
      plannedAmount,
      allowDuplicate,
    }),
    run: async ({ authz, weddingId }, { allowDuplicate: allowed, ...input }) => {
      const { categories } = await budgetService.getOverview(authz, weddingId)
      const match = categories.find((category) => sameText(category.name, input.name))
      if (match && !allowed) {
        throw duplicateError(`${match.name} already exists (category ${match.id})`)
      }
      return toCategorySummary(await budgetService.createCategory(authz, weddingId, input))
    },
    auditChanges: (result) => ({ categoryId: result.categoryId }),
  }),

  defineAgentTool({
    name: 'update_budget_category',
    title: 'Update budget category',
    description: 'Rename a budget category or change its planned amount.',
    access: 'write',
    idempotent: true,
    permissions: { budget: ['update'] },
    input: z.strictObject({
      categoryId,
      name: createCategorySchema.shape.name.optional(),
      plannedAmount,
    }),
    run: async ({ authz, weddingId }, input) => {
      const { categoryId: _, ...changes } = input
      assertHasChanges(changes)
      return toCategorySummary(await budgetService.updateCategory(authz, weddingId, input))
    },
    auditChanges: ({ totals }) => ({ plannedAmount: totals.plannedAmount }),
  }),

  defineAgentTool({
    name: 'add_budget_expense',
    title: 'Add budget expense',
    description:
      'Add a cost to a budget category. Use estimatedAmount for what it should cost and paidAmount only for money already paid. This records spending, it does not pay anyone.',
    access: 'write',
    permissions: { budget: ['read', 'create'] },
    input: z.strictObject({
      categoryId,
      description: expenseFields.description,
      ...expenseDetails,
      allowDuplicate,
    }),
    run: async ({ authz, weddingId }, { allowDuplicate: allowed, ...input }) => {
      const { categories } = await budgetService.getOverview(authz, weddingId)
      const match = categories
        .find((category) => category.id === input.categoryId)
        ?.expenses.find((expense) => sameText(expense.description, input.description))
      if (match && !allowed) {
        throw duplicateError(
          `${match.description} is already in this category (expense ${match.id})`
        )
      }
      const { paidAmount: amount, dueOn, paidOn, refundedOn, ...rest } = input
      const expense = await budgetService.createExpense(authz, weddingId, {
        ...rest,
        amount,
        dueAt: toDate(dueOn),
        paidAt: toDate(paidOn),
        refundedAt: toDate(refundedOn),
      })
      return { categoryId: expense.categoryId, ...toExpenseSummary(expense) }
    },
    auditChanges: ({ expenseId }) => ({ expenseId }),
  }),

  defineAgentTool({
    name: 'update_budget_expense',
    title: 'Update budget expense',
    description:
      'Change a cost already in the budget, for example to record a payment. paidAmount replaces the total paid, so add a new payment to the current paidAmount first. Only the fields given change, and null clears a date or notes.',
    access: 'write',
    idempotent: true,
    permissions: { budget: ['update'] },
    input: z.strictObject({
      expenseId: categoryId,
      description: expenseFields.description.optional(),
      ...expenseDetails,
    }),
    run: async ({ authz, weddingId }, input) => {
      const { expenseId, paidAmount: amount, dueOn, paidOn, refundedOn, ...rest } = input
      assertHasChanges({ ...rest, amount, dueOn, paidOn, refundedOn })
      const expense = await budgetService.updateExpense(authz, weddingId, {
        ...rest,
        expenseId,
        amount,
        dueAt: toDate(dueOn),
        paidAt: toDate(paidOn),
        refundedAt: toDate(refundedOn),
      })
      return { categoryId: expense.categoryId, ...toExpenseSummary(expense) }
    },
    auditChanges: ({ estimatedAmount: estimated, paidAmount: paid }) => ({ estimated, paid }),
  }),
]
