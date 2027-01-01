/**
 * Mood Board Domain - Repository
 */

import type { Prisma, PrismaClient } from '@prisma/client'
import type {
  MoodBoardFeedback,
  MoodBoardItem,
  NewMoodBoardItem,
} from '~/server/domains/mood-board/mood-board.types'

const DEFAULT_BOARD = 'default'

const inDefaultBoard = (weddingId: string) => ({ board: { weddingId, slug: DEFAULT_BOARD } })

const withFeedback = {
  feedback: {
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.MoodBoardItemInclude

type ItemRow = Prisma.MoodBoardItemGetPayload<{ include: typeof withFeedback }>

const toItem = (row: ItemRow): MoodBoardItem => ({
  id: row.id,
  type: row.type,
  url: row.url,
  name: row.name,
  sourceUrl: row.sourceUrl,
  createdAt: row.createdAt,
  feedback: row.feedback.map(({ userId, user, reaction, note }) => ({
    userId,
    authorName: user.name?.trim() || 'Someone',
    reaction,
    note,
  })),
})

export class MoodBoardRepository {
  constructor(private db: PrismaClient) {}

  async findItems(weddingId: string): Promise<MoodBoardItem[]> {
    const rows = await this.db.moodBoardItem.findMany({
      where: inDefaultBoard(weddingId),
      include: withFeedback,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    })
    return rows.map(toItem)
  }

  async countItems(weddingId: string): Promise<number> {
    return this.db.moodBoardItem.count({ where: inDefaultBoard(weddingId) })
  }

  async hasItemWithUrl(weddingId: string, url: string): Promise<boolean> {
    const item = await this.db.moodBoardItem.findFirst({
      where: { ...inDefaultBoard(weddingId), url },
      select: { id: true },
    })
    return item !== null
  }

  /** Adds items to the wedding's board, creating the board the first time. */
  async addItems(weddingId: string, items: NewMoodBoardItem[]): Promise<void> {
    const key = { weddingId, slug: DEFAULT_BOARD }
    const board = await this.db.moodBoard.upsert({
      where: { weddingId_slug: key },
      create: key,
      update: {},
      select: { id: true },
    })
    await this.db.moodBoardItem.createMany({
      data: items.map((item) => ({ ...item, boardId: board.id })),
    })
  }

  async findItemInWedding(itemId: string, weddingId: string): Promise<MoodBoardItem | null> {
    const row = await this.db.moodBoardItem.findFirst({
      where: { id: itemId, board: { weddingId } },
      include: withFeedback,
    })
    return row && toItem(row)
  }

  async saveFeedback(
    itemId: string,
    userId: string,
    feedback: Pick<MoodBoardFeedback, 'reaction' | 'note'>
  ): Promise<void> {
    await this.db.moodBoardFeedback.upsert({
      where: { itemId_userId: { itemId, userId } },
      create: { itemId, userId, ...feedback },
      update: feedback,
    })
  }

  async deleteFeedback(itemId: string, userId: string): Promise<void> {
    await this.db.moodBoardFeedback.deleteMany({ where: { itemId, userId } })
  }

  async deleteItem(itemId: string): Promise<void> {
    await this.db.moodBoardItem.deleteMany({ where: { id: itemId } })
  }
}
