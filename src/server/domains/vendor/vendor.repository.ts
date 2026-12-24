/**
 * Vendor Domain - Repository
 *
 * Database operations for the Vendor and VendorQuote entities.
 */

import {
  Prisma,
  type PrismaClient,
  type Vendor as PrismaVendor,
  type VendorCategoryConfig as PrismaVendorCategoryConfig,
  type VendorImage as PrismaVendorImage,
  type VendorNote as PrismaVendorNote,
  type VendorQuote as PrismaVendorQuote,
  type VendorQuoteFile as PrismaVendorQuoteFile,
  type QuoteType,
  type VendorCategory,
  type VendorStatus,
} from '@prisma/client'

import type {
  FieldDefinition,
  Vendor,
  VendorCategoryConfig,
  VendorCustomFields,
  VendorFieldDefinition,
  VendorImage,
  VendorNote,
  VendorNoteActorType,
  VendorQuote,
  VendorQuoteFile,
  VendorRatingRecord,
  VendorWithQuotes,
} from '~/server/domains/vendor/vendor.types'

export class VendorRepository {
  constructor(private db: PrismaClient) {}

  /**
   * Find all vendors for a wedding (with latest quote), optionally filtered by category
   */
  async findAllByWeddingId(
    weddingId: string,
    category?: VendorCategory
  ): Promise<VendorWithQuotes[]> {
    const rows = await this.db.vendor.findMany({
      where: { weddingId, ...(category ? { category } : {}) },
      include: {
        quotes: { include: { files: true }, orderBy: { quoteDate: 'desc' } },
        images: { orderBy: { order: 'asc' } },
        ratings: {
          include: {
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ category: 'asc' }, { createdAt: 'asc' }],
    })
    return rows.map(this.serializeVendorWithQuotes)
  }

  /**
   * Find all vendors for a user's wedding in a single JOIN query (avoids N+1 weddingId lookup)
   */
  async findAllByUserId(userId: string, category?: VendorCategory): Promise<VendorWithQuotes[]> {
    const rows = await this.db.vendor.findMany({
      where: {
        wedding: { userWeddings: { some: { userId } } },
        ...(category ? { category } : {}),
      },
      include: {
        quotes: { include: { files: true }, orderBy: { quoteDate: 'desc' } },
        images: { orderBy: { order: 'asc' } },
        ratings: {
          include: {
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: [{ category: 'asc' }, { createdAt: 'asc' }],
    })
    return rows.map(this.serializeVendorWithQuotes)
  }

  /**
   * Find a vendor by ID including all quotes
   */
  async findByIdWithQuotes(id: string): Promise<VendorWithQuotes | null> {
    const row = await this.db.vendor.findUnique({
      where: { id },
      include: {
        quotes: { include: { files: true }, orderBy: { quoteDate: 'desc' } },
        images: { orderBy: { order: 'asc' } },
        ratings: {
          include: {
            user: { select: { name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    })
    if (!row) return null
    return this.serializeVendorWithQuotes(row)
  }

  async findById(id: string): Promise<Vendor | null> {
    const row = await this.db.vendor.findUnique({ where: { id } })
    if (!row) return null
    return this.serializeVendor(row)
  }

  async findCustomFieldsById(id: string): Promise<VendorCustomFields> {
    const row = await this.db.vendor.findUnique({
      where: { id },
      select: { customFields: true },
    })
    return this.parseCustomFields(row?.customFields ?? null)
  }

  /**
   * Create a new vendor
   */
  async create(data: {
    weddingId: string
    category: VendorCategory
    name: string
    location?: string
    website?: string
    instagram?: string
    contactName?: string
    contactEmail?: string
    contactPhone?: string
  }): Promise<Vendor> {
    const row = await this.db.vendor.create({ data })
    return this.serializeVendor(row)
  }

  /**
   * Update vendor fields (contact, location, social links, etc.)
   */
  async update(
    id: string,
    data: {
      name?: string
      location?: string
      website?: string
      instagram?: string
      contactName?: string
      contactEmail?: string
      contactPhone?: string
      notes?: string | null
      contacted?: boolean
      status?: VendorStatus
      customFields?: Prisma.InputJsonValue | null
    }
  ): Promise<Vendor> {
    const { customFields, ...rest } = data
    const row = await this.db.vendor.update({
      where: { id },
      data: {
        ...rest,
        ...(customFields !== undefined
          ? { customFields: customFields === null ? Prisma.JsonNull : customFields }
          : {}),
      },
    })
    return this.serializeVendor(row)
  }

  /**
   * Update vendor status only
   */
  async updateStatus(id: string, status: VendorStatus): Promise<Vendor> {
    const row = await this.db.vendor.update({ where: { id }, data: { status } })
    return this.serializeVendor(row)
  }

  /**
   * Find all file URLs belonging to a vendor (across all quotes).
   * Used for blob cleanup before cascade-deleting a vendor.
   */
  async findAllFileUrlsByVendorId(vendorId: string): Promise<string[]> {
    const files = await this.db.vendorQuoteFile.findMany({
      where: { quote: { vendorId } },
      select: { url: true },
    })
    return files.map((f) => f.url)
  }

  /**
   * Find all file URLs for a specific quote.
   * Used for blob cleanup before deleting a quote.
   */
  async findAllFileUrlsByQuoteId(quoteId: string): Promise<string[]> {
    const files = await this.db.vendorQuoteFile.findMany({
      where: { quoteId },
      select: { url: true },
    })
    return files.map((f) => f.url)
  }

  /**
   * Delete a vendor (cascades to quotes via DB)
   */
  async delete(id: string): Promise<Vendor> {
    const row = await this.db.vendor.delete({ where: { id } })
    return this.serializeVendor(row)
  }

  /**
   * Check if a vendor belongs to a wedding
   */
  async belongsToWedding(id: string, weddingId: string): Promise<boolean> {
    const vendor = await this.db.vendor.findFirst({
      where: { id, weddingId },
      select: { id: true },
    })
    return vendor !== null
  }

  /**
   * Create a new quote for a vendor
   */
  async createQuote(data: {
    vendorId: string
    price: number
    quoteType: QuoteType
    quoteDate: Date
    notes?: string
  }): Promise<VendorQuote> {
    const row = await this.db.vendorQuote.create({
      data: { ...data, price: new Prisma.Decimal(data.price) },
      include: { files: true },
    })
    return this.serializeQuote(row)
  }

  /**
   * Update a quote
   */
  async updateQuote(
    id: string,
    data: {
      price?: number
      quoteType?: QuoteType
      quoteDate?: Date
      notes?: string
    }
  ): Promise<VendorQuote> {
    const row = await this.db.vendorQuote.update({
      where: { id },
      data: {
        ...data,
        ...(data.price !== undefined ? { price: new Prisma.Decimal(data.price) } : {}),
      },
      include: { files: true },
    })
    return this.serializeQuote(row)
  }

  /**
   * Delete a quote
   */
  async deleteQuote(id: string): Promise<VendorQuote> {
    const row = await this.db.vendorQuote.delete({ where: { id }, include: { files: true } })
    return this.serializeQuote(row)
  }

  /**
   * Check if a quote belongs to a vendor
   */
  async quoteBelongsToVendor(quoteId: string, vendorId: string): Promise<boolean> {
    const quote = await this.db.vendorQuote.findFirst({
      where: { id: quoteId, vendorId },
      select: { id: true },
    })
    return quote !== null
  }

  async createVendorNote(data: {
    vendorId: string
    weddingId: string
    message: string
    actorType: VendorNoteActorType
  }): Promise<VendorNote> {
    const row = await this.db.vendorNote.create({ data })
    return this.serializeVendorNote(row)
  }

  async findNotesByVendorId(vendorId: string): Promise<VendorNote[]> {
    const rows = await this.db.vendorNote.findMany({
      where: { vendorId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    return rows.map((row) => this.serializeVendorNote(row))
  }

  async findCategoryConfig(
    weddingId: string,
    category: VendorCategory
  ): Promise<VendorCategoryConfig | null> {
    const weddingConfig = await this.db.vendorCategoryConfig.findFirst({
      where: {
        weddingId,
        category,
      },
    })

    if (weddingConfig) {
      return this.serializeVendorCategoryConfig(weddingConfig)
    }

    const systemConfig = await this.db.vendorCategoryConfig.findFirst({
      where: {
        weddingId: null,
        category,
      },
    })

    return systemConfig ? this.serializeVendorCategoryConfig(systemConfig) : null
  }

  async upsertCategoryConfig(data: {
    weddingId: string
    category: VendorCategory
    fieldDefinitions: VendorFieldDefinition[]
  }): Promise<VendorCategoryConfig> {
    const row = await this.db.vendorCategoryConfig.upsert({
      where: {
        weddingId_category: {
          weddingId: data.weddingId,
          category: data.category,
        },
      },
      create: {
        weddingId: data.weddingId,
        category: data.category,
        fieldDefinitions: data.fieldDefinitions as Prisma.InputJsonValue,
      },
      update: {
        fieldDefinitions: data.fieldDefinitions as Prisma.InputJsonValue,
      },
    })
    return this.serializeVendorCategoryConfig(row)
  }

  // ─── Image operations ────────────────────────────────────────────────────

  /**
   * Save image records for a vendor (batch insert) and return them ordered
   */
  async saveImages(
    vendorId: string,
    images: { name: string; url: string; key: string; size: number; source: 'manual' | 'website' }[]
  ): Promise<VendorImage[]> {
    return this.db.$transaction(async (tx) => {
      await tx.vendorImage.createMany({
        data: images.map((img) => ({ ...img, vendorId })),
      })
      const rows = await tx.vendorImage.findMany({
        where: { vendorId },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      })
      return rows.map((row) => this.serializeVendorImage(row))
    })
  }

  /**
   * Check if an image belongs to a vendor
   */
  async imageBelongsToVendor(imageId: string, vendorId: string): Promise<boolean> {
    const image = await this.db.vendorImage.findFirst({
      where: { id: imageId, vendorId },
      select: { id: true },
    })
    return image !== null
  }

  /**
   * Delete a single image record and return it (caller uses the key for blob cleanup)
   */
  async deleteImage(imageId: string): Promise<VendorImage> {
    const row = await this.db.vendorImage.delete({ where: { id: imageId } })
    return this.serializeVendorImage(row)
  }

  /**
   * Set one image as primary — clears all others for the vendor first, inside a transaction
   */
  async setCoverImage(vendorId: string, imageId: string): Promise<VendorImage> {
    return this.db.$transaction(async (tx) => {
      await tx.vendorImage.updateMany({
        where: { vendorId },
        data: { isPrimary: false },
      })
      const row = await tx.vendorImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      })
      return this.serializeVendorImage(row)
    })
  }

  /**
   * Return all blob keys for a vendor's images (used for cleanup before vendor deletion)
   */
  async getVendorImageKeys(vendorId: string): Promise<string[]> {
    const images = await this.db.vendorImage.findMany({
      where: { vendorId },
      select: { key: true },
    })
    return images.map((img) => img.key)
  }

  // ─── Quote file operations ────────────────────────────────────────────────

  /**
   * Count existing files for a quote
   */
  async countFilesByQuoteId(quoteId: string): Promise<number> {
    return this.db.vendorQuoteFile.count({ where: { quoteId } })
  }

  /**
   * Create file records for a quote (batch)
   */
  async createQuoteFiles(
    quoteId: string,
    files: { name: string; url: string; key: string; size: number }[]
  ): Promise<VendorQuoteFile[]> {
    return this.db.$transaction(async (tx) => {
      await tx.vendorQuoteFile.createMany({
        data: files.map((f) => ({ ...f, quoteId })),
      })
      return tx.vendorQuoteFile.findMany({
        where: { quoteId },
        orderBy: { createdAt: 'desc' },
      })
    })
  }

  /**
   * Delete a single file record
   */
  async deleteQuoteFile(fileId: string): Promise<VendorQuoteFile> {
    return this.db.vendorQuoteFile.delete({ where: { id: fileId } })
  }

  /**
   * Check if a file belongs to a quote
   */
  async fileBelongsToQuote(fileId: string, quoteId: string): Promise<boolean> {
    const file = await this.db.vendorQuoteFile.findFirst({
      where: { id: fileId, quoteId },
      select: { id: true },
    })
    return file !== null
  }

  async setRatingForUser(
    vendorId: string,
    userId: string,
    stars: number
  ): Promise<VendorRatingRecord> {
    return this.db.vendorRating.upsert({
      where: {
        vendorId_userId: { vendorId, userId },
      },
      update: { stars },
      create: { vendorId, userId, stars },
      select: { id: true, vendorId: true, userId: true, stars: true },
    })
  }

  // ─── Private serializers ────────────────────────────────────────────────────

  private serializeQuote(row: PrismaVendorQuote & { files: PrismaVendorQuoteFile[] }): VendorQuote {
    return { ...row, price: parseFloat(row.price.toString()) }
  }

  private serializeVendor(row: PrismaVendor): Vendor {
    return {
      ...row,
      customFields: this.parseCustomFields(row.customFields),
    }
  }

  private serializeVendorCategoryConfig(row: PrismaVendorCategoryConfig): VendorCategoryConfig {
    return {
      ...row,
      fieldDefinitions: this.parseFieldDefinitions(row.fieldDefinitions),
    }
  }

  private serializeVendorNote(row: PrismaVendorNote): VendorNote {
    return {
      ...row,
      actorType: row.actorType as VendorNoteActorType,
    }
  }

  private serializeVendorImage(row: PrismaVendorImage): VendorImage {
    return { ...row, source: row.source as VendorImage['source'] }
  }

  private serializeVendorWithQuotes = (
    row: PrismaVendor & {
      quotes: (PrismaVendorQuote & { files: PrismaVendorQuoteFile[] })[]
      images: PrismaVendorImage[]
      ratings: { userId: string; stars: number; user: { name: string | null; email: string } }[]
    }
  ): VendorWithQuotes => {
    const { quotes, images, ratings: rawRatings, ...vendorRow } = row
    const ratings = rawRatings.map((rating) => ({
      userId: rating.userId,
      userLabel: rating.user.name ?? rating.user.email,
      stars: rating.stars,
    }))
    const average =
      ratings.length > 0
        ? Number(
            (ratings.reduce((acc, rating) => acc + rating.stars, 0) / ratings.length).toFixed(2)
          )
        : null

    return {
      ...this.serializeVendor(vendorRow),
      quotes: quotes.map((q) => this.serializeQuote(q)),
      images: images.map((img) => this.serializeVendorImage(img)),
      ratingSummary: {
        average,
        ratings,
        currentUserRating: null,
      },
    }
  }

  private parseCustomFields(customFields: Prisma.JsonValue | null): VendorCustomFields {
    if (!customFields || typeof customFields !== 'object' || Array.isArray(customFields)) {
      return null
    }

    return Object.fromEntries(
      Object.entries(customFields).map(([key, value]) => [
        key,
        typeof value === 'string' ? value : '',
      ])
    )
  }

  private parseFieldDefinitions(fieldDefinitions: Prisma.JsonValue): FieldDefinition[] {
    if (!Array.isArray(fieldDefinitions)) {
      return []
    }

    return fieldDefinitions.map((fieldDefinition) => {
      const record = fieldDefinition as Record<string, unknown>
      return {
        key: String(record.key ?? ''),
        label: String(record.label ?? ''),
        type: (record.type as VendorFieldDefinition['type']) ?? 'text',
        displayOrder: Number(record.displayOrder ?? 0),
      }
    })
  }
}
