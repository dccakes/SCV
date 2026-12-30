import type { PrismaClient } from '@prisma/client'
import { MoodBoardRepository } from '~/server/domains/mood-board/mood-board.repository'

const item = {
  findMany: jest.fn(),
  findFirst: jest.fn(),
  count: jest.fn(),
  createMany: jest.fn(),
  deleteMany: jest.fn(),
}
const board = { upsert: jest.fn() }
const feedback = { upsert: jest.fn(), deleteMany: jest.fn() }

const DEFAULT_BOARD = { board: { weddingId: 'wedding-1', slug: 'default' } }
const createdAt = new Date('2026-12-30')

const row = (authorName: string | null) => ({
  id: 'item-1',
  boardId: 'board-1',
  type: 'IMAGE',
  url: 'https://example.com/a.jpg',
  name: 'a.jpg',
  sourceUrl: null,
  createdAt,
  feedback: [
    {
      id: 'feedback-1',
      itemId: 'item-1',
      userId: 'user-1',
      reaction: 'LIKE',
      note: 'The colors',
      createdAt,
      user: { name: authorName },
    },
  ],
})

describe('MoodBoardRepository', () => {
  const repository = new MoodBoardRepository({
    moodBoard: board,
    moodBoardItem: item,
    moodBoardFeedback: feedback,
  } as unknown as PrismaClient)

  beforeEach(() => jest.resetAllMocks())

  it("should return the wedding's items with who said what", async () => {
    item.findMany.mockResolvedValue([row('Jane')])

    expect(await repository.findItems('wedding-1')).toEqual([
      {
        id: 'item-1',
        type: 'IMAGE',
        url: 'https://example.com/a.jpg',
        name: 'a.jpg',
        sourceUrl: null,
        createdAt,
        feedback: [{ userId: 'user-1', authorName: 'Jane', reaction: 'LIKE', note: 'The colors' }],
      },
    ])
    expect(item.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: DEFAULT_BOARD }))
  })

  it.each([null, '  '])('should show a fallback when the author name is %p', async (name) => {
    item.findMany.mockResolvedValue([row(name)])

    const [found] = await repository.findItems('wedding-1')

    expect(found?.feedback[0]?.authorName).toBe('Someone')
  })

  it("should count only the wedding's items", async () => {
    item.count.mockResolvedValue(4)

    expect(await repository.countItems('wedding-1')).toBe(4)
    expect(item.count).toHaveBeenCalledWith({ where: DEFAULT_BOARD })
  })

  it.each([
    [{ id: 'item-1' }, true],
    [null, false],
  ])('should tell whether an address is already on the board (%p)', async (found, expected) => {
    item.findFirst.mockResolvedValue(found)

    expect(await repository.hasItemWithUrl('wedding-1', 'https://example.com/a.jpg')).toBe(expected)
  })

  it('should add items to the default board, creating it when needed', async () => {
    board.upsert.mockResolvedValue({ id: 'board-1' })
    const newItem = { type: 'IMAGE' as const, url: 'https://example.com/a.jpg', name: 'a.jpg' }

    await repository.addItems('wedding-1', [newItem as never])

    expect(board.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { weddingId: 'wedding-1', slug: 'default' }, update: {} })
    )
    expect(item.createMany).toHaveBeenCalledWith({ data: [{ ...newItem, boardId: 'board-1' }] })
  })

  it("should not find an item that belongs to another wedding's board", async () => {
    item.findFirst.mockResolvedValue(null)

    expect(await repository.findItemInWedding('item-1', 'wedding-2')).toBeNull()
    expect(item.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'item-1', board: { weddingId: 'wedding-2' } } })
    )
  })

  it('should keep one piece of feedback per person and item', async () => {
    await repository.saveFeedback('item-1', 'user-1', { reaction: 'LIKE', note: null })

    expect(feedback.upsert).toHaveBeenCalledWith({
      where: { itemId_userId: { itemId: 'item-1', userId: 'user-1' } },
      create: { itemId: 'item-1', userId: 'user-1', reaction: 'LIKE', note: null },
      update: { reaction: 'LIKE', note: null },
    })
  })

  it("should delete only that person's feedback", async () => {
    await repository.deleteFeedback('item-1', 'user-1')

    expect(feedback.deleteMany).toHaveBeenCalledWith({
      where: { itemId: 'item-1', userId: 'user-1' },
    })
  })

  it('should delete an item', async () => {
    await repository.deleteItem('item-1')

    expect(item.deleteMany).toHaveBeenCalledWith({ where: { id: 'item-1' } })
  })
})
