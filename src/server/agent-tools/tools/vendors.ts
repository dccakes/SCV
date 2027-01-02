import { QuoteType, VendorCategory, VendorStatus } from '@prisma/client'
import { TRPCError } from '@trpc/server'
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
  today,
} from '~/server/agent-tools/tools/shared'
import {
  createQuoteSchema,
  createVendorSchema,
  updateQuoteSchema,
  updateVendorSchema,
  type Vendor,
  type VendorQuote,
  vendorService,
} from '~/server/domains/vendor'
import { NotFoundError } from '~/server/shared/domain-error'

const category = z.enum(VendorCategory)
const status = z
  .enum(VendorStatus)
  .describe('SELECTED means booked. DECLINED means the couple turned them down')
const vendorId = id.describe('From list_vendors')

const toQuoteSummary = (quote: Omit<VendorQuote, 'files'>) => ({
  quoteId: quote.id,
  price: quote.price,
  quoteType: quote.quoteType,
  quoteDate: toDateString(quote.quoteDate),
  notes: quote.notes,
})

const toVendorDetails = (vendor: Vendor) => ({
  vendorId: vendor.id,
  name: vendor.name,
  category: vendor.category,
  status: vendor.status,
  contacted: vendor.contacted,
  location: vendor.location,
  website: vendor.website,
  instagram: vendor.instagram,
  contactName: vendor.contactName,
  contactEmail: vendor.contactEmail,
  contactPhone: vendor.contactPhone,
  scratchpad: vendor.notes,
  customFields: vendor.customFields,
})

/** Not every category has field definitions, which is not a reason to fail the read. */
const getFieldDefinitions = async (
  { authz, weddingId }: AgentToolContext,
  vendorCategory: VendorCategory
) => {
  try {
    const config = await vendorService.getCategoryConfig(authz, weddingId, vendorCategory)
    return config.fieldDefinitions.map(({ key, label, type }) => ({ key, label, type }))
  } catch (error) {
    // Services are moving from TRPCError to domain errors, so either can arrive here.
    const isNotFound =
      error instanceof NotFoundError || (error instanceof TRPCError && error.code === 'NOT_FOUND')
    if (isNotFound) return []
    throw error
  }
}

export const vendorTools = [
  defineAgentTool({
    name: 'list_vendors',
    title: 'List vendors',
    description:
      'List the vendors being considered or booked, with status, main contact and latest quote. Prices are in the currency shown by get_budget.',
    access: 'read',
    permissions: { vendor: ['read'], vendor_quote: ['read'] },
    input: z.strictObject({
      query: z
        .string()
        .trim()
        .max(100)
        .optional()
        .describe('Words from the vendor name or contact'),
      category: category.optional(),
      status: status.optional(),
    }),
    run: async ({ authz, weddingId }, input) => {
      const vendors = await vendorService.getVendorsForWedding(authz, weddingId, input.category)
      return {
        vendors: vendors
          .filter((vendor) => !input.status || vendor.status === input.status)
          .filter((vendor) => includesText([vendor.name, vendor.contactName], input.query))
          .map((vendor) => ({
            vendorId: vendor.id,
            name: vendor.name,
            category: vendor.category,
            status: vendor.status,
            contacted: vendor.contacted,
            contactName: vendor.contactName,
            contactEmail: vendor.contactEmail,
            contactPhone: vendor.contactPhone,
            averageRating: vendor.ratingSummary.average,
            quoteCount: vendor.quotes.length,
            latestQuote: vendor.quotes[0] ? toQuoteSummary(vendor.quotes[0]) : null,
          })),
      }
    },
  }),

  defineAgentTool({
    name: 'get_vendor',
    title: 'Get vendor',
    description:
      'Get everything about one vendor: contact details, all quotes with their attached files, the dated notes log, and which custom fields this category uses.',
    access: 'read',
    permissions: { vendor: ['read'], vendor_quote: ['read'] },
    input: z.strictObject({ vendorId }),
    run: async (ctx, input) => {
      const { authz, weddingId, actor } = ctx
      const vendor = await vendorService.getVendorWithQuotes(authz, input.vendorId, weddingId)
      const [notes, customFieldDefinitions] = await Promise.all([
        vendorService.getNotes(authz, input.vendorId, weddingId),
        getFieldDefinitions(ctx, vendor.category),
      ])
      return {
        ...toVendorDetails(vendor),
        averageRating: vendor.ratingSummary.average,
        customFieldDefinitions,
        quotes: vendor.quotes.map((quote) => ({
          ...toQuoteSummary(quote),
          files: quote.files.map((file) => ({
            name: file.name,
            // Anyone holding the link can open the file, so only Etta's read_pdf gets it.
            ...(actor.type === 'etta' ? { url: file.url } : {}),
          })),
        })),
        notes: notes.slice(0, 30).map(({ message, createdAt }) => ({
          message,
          date: createdAt.toISOString(),
        })),
      }
    },
  }),

  defineAgentTool({
    name: 'add_vendor',
    title: 'Add vendor',
    description:
      'Add a vendor the couple is considering. It starts as not booked: use update_vendor to change its status and add_vendor_quote for prices. Does not contact the vendor.',
    access: 'write',
    permissions: { vendor: ['read', 'create'] },
    input: z.strictObject({ ...createVendorSchema.shape, allowDuplicate }),
    run: async ({ authz, weddingId }, { allowDuplicate: allowed, ...input }) => {
      const vendors = await vendorService.getVendorsForWedding(authz, weddingId, input.category)
      const match = vendors.find((vendor) => sameText(vendor.name, input.name))
      if (match && !allowed) {
        throw duplicateError(`${match.name} is already in this category (vendor ${match.id})`)
      }
      return toVendorDetails(await vendorService.createVendor(authz, weddingId, input))
    },
    auditChanges: ({ vendorId: created }) => ({ vendorId: created }),
  }),

  defineAgentTool({
    name: 'update_vendor',
    title: 'Update vendor',
    description:
      'Change vendor details or status, for example SELECTED once booked. Only the fields given change. An empty string clears a contact field. Does not contact the vendor.',
    access: 'write',
    idempotent: true,
    permissions: { vendor: ['update', 'read'] },
    input: z.strictObject({
      ...updateVendorSchema.omit({ notes: true, customFields: true, contacted: true }).shape,
      vendorId,
      status: status.optional(),
      contacted: z.boolean().optional().describe('Whether the couple has been in touch'),
      customFields: updateVendorSchema.shape.customFields
        .unwrap()
        .unwrap()
        .optional()
        .describe(
          'Values by field key, from customFieldDefinitions in get_vendor. Others are kept'
        ),
      scratchpad: updateVendorSchema.shape.notes.describe(
        'Replaces the whole scratchpad, so read it first. To log something that happened use add_vendor_note'
      ),
    }),
    run: async ({ authz, weddingId }, { scratchpad: notes, ...input }) => {
      const { vendorId: _, ...changes } = { ...input, notes }
      assertHasChanges(changes)
      const before = await vendorService.getVendorWithQuotes(authz, input.vendorId, weddingId)
      const vendor = await vendorService.updateVendor(authz, input.vendorId, weddingId, {
        ...input,
        notes,
      })
      return {
        ...toVendorDetails(vendor),
        ...(notes === undefined ? {} : { previousScratchpad: before.notes }),
      }
    },
  }),

  defineAgentTool({
    name: 'add_vendor_note',
    title: 'Log vendor note',
    description:
      "Add a dated entry to a vendor's notes log, such as a call, a follow-up or something learned about them.",
    access: 'write',
    permissions: { vendor: ['update'] },
    input: z.strictObject({ vendorId, message: z.string().trim().min(1).max(2000) }),
    run: async ({ authz, weddingId, actor }, input) => {
      const note = await vendorService.addVendorNote(
        authz,
        input.vendorId,
        weddingId,
        input.message,
        actor.type === 'etta' ? 'etta' : 'couple'
      )
      return { noteId: note.id }
    },
    auditChanges: (result) => result,
  }),

  defineAgentTool({
    name: 'add_vendor_quote',
    title: 'Add vendor quote',
    description:
      'Record a price a vendor quoted. This does not change the budget or book the vendor.',
    access: 'write',
    permissions: { vendor: ['read'], vendor_quote: ['read', 'create'] },
    input: z.strictObject({
      vendorId,
      price: createQuoteSchema.shape.price.describe('In the budget currency'),
      quoteType: z.enum(QuoteType).default('FLAT_FEE').describe('PER_GUEST if priced per person'),
      quoteDate: isoDate.optional().describe('YYYY-MM-DD. Defaults to today'),
      notes: createQuoteSchema.shape.notes.describe('What the price includes'),
      allowDuplicate,
    }),
    run: async ({ authz, weddingId }, { allowDuplicate: allowed, ...input }) => {
      const quoteDate = input.quoteDate ?? today()
      const vendor = await vendorService.getVendorWithQuotes(authz, input.vendorId, weddingId)
      const match = vendor.quotes.find(
        (quote) =>
          quote.price === input.price &&
          quote.quoteType === input.quoteType &&
          toDateString(quote.quoteDate) === quoteDate
      )
      if (match && !allowed) throw duplicateError(`That quote is already saved (quote ${match.id})`)

      const quote = await vendorService.addQuote(authz, input.vendorId, weddingId, {
        ...input,
        quoteDate,
      })
      return { vendorId: input.vendorId, ...toQuoteSummary(quote) }
    },
    auditChanges: ({ quoteId }) => ({ quoteId }),
  }),

  defineAgentTool({
    name: 'update_vendor_quote',
    title: 'Update vendor quote',
    description: 'Correct a saved quote. Only the fields given change.',
    access: 'write',
    idempotent: true,
    permissions: { vendor_quote: ['update'] },
    input: z.strictObject({
      vendorId,
      quoteId: id.describe('From get_vendor'),
      price: updateQuoteSchema.shape.price,
      quoteType: z.enum(QuoteType).optional(),
      quoteDate: isoDate.optional().describe('YYYY-MM-DD'),
      notes: updateQuoteSchema.shape.notes.describe('Replaces the current notes'),
    }),
    run: async ({ authz, weddingId }, input) => {
      const { vendorId: vendor, quoteId, ...changes } = input
      assertHasChanges(changes)
      const quote = await vendorService.updateQuote(authz, quoteId, vendor, weddingId, input)
      return { vendorId: vendor, ...toQuoteSummary(quote) }
    },
  }),
]
