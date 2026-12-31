/**
 * Mood Board Repository - Jest Manual Mock
 */

import type { MoodBoardItem } from '~/server/domains/mood-board/mood-board.types'

export const mockMoodBoardItem: MoodBoardItem = {
  id: 'item-1',
  type: 'IMAGE',
  url: 'https://store.public.blob.vercel-storage.com/mood-boards/wedding-1/a.jpg',
  name: 'a.jpg',
  sourceUrl: null,
  createdAt: new Date('2026-12-30'),
  feedback: [],
}

export const mockFindItems = jest.fn()
export const mockCountItems = jest.fn()
export const mockHasItemWithUrl = jest.fn()
export const mockAddItems = jest.fn()
export const mockFindItemInWedding = jest.fn()
export const mockSaveFeedback = jest.fn()
export const mockDeleteFeedback = jest.fn()
export const mockDeleteItem = jest.fn()

export const MoodBoardRepository = jest.fn().mockImplementation(() => ({
  findItems: mockFindItems,
  countItems: mockCountItems,
  hasItemWithUrl: mockHasItemWithUrl,
  addItems: mockAddItems,
  findItemInWedding: mockFindItemInWedding,
  saveFeedback: mockSaveFeedback,
  deleteFeedback: mockDeleteFeedback,
  deleteItem: mockDeleteItem,
}))

export const resetMocks = (): void => {
  mockFindItems.mockReset().mockResolvedValue([])
  mockCountItems.mockReset().mockResolvedValue(0)
  mockHasItemWithUrl.mockReset().mockResolvedValue(false)
  mockAddItems.mockReset().mockResolvedValue(undefined)
  mockFindItemInWedding.mockReset().mockResolvedValue(null)
  mockSaveFeedback.mockReset().mockResolvedValue(undefined)
  mockDeleteFeedback.mockReset().mockResolvedValue(undefined)
  mockDeleteItem.mockReset().mockResolvedValue(undefined)
}
