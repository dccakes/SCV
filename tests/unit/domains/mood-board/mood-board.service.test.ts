jest.mock('~/lib/auth-permissions')
jest.mock('~/server/domains/mood-board/mood-board.repository')

import { MAX_MOOD_BOARD_ITEMS } from '~/lib/upload-config'
import type { AuthzContext } from '~/server/authz/authorization.types'
// @ts-expect-error - Importing mock functions from mocked module
import {
  MoodBoardRepository,
  mockAddItems,
  mockCountItems,
  mockDeleteFeedback,
  mockDeleteItem,
  mockFindItemInWedding,
  mockFindItems,
  mockHasItemWithUrl,
  mockMoodBoardItem,
  mockSaveFeedback,
  resetMocks,
} from '~/server/domains/mood-board/mood-board.repository'
import { MoodBoardService } from '~/server/domains/mood-board/mood-board.service'
import type { MoodBoardMedia } from '~/server/domains/mood-board/mood-board.types'
import { ConflictError, NotFoundError, ValidationError } from '~/server/shared/domain-error'

const BLOB = 'https://store.public.blob.vercel-storage.com'
const WEDDING = 'wedding-1'

const contextFor = (role: string): AuthzContext => ({
  userId: 'user-1',
  activeOrganization: { organizationId: 'org-1', role },
})
const member = contextFor('member')

const media: jest.Mocked<MoodBoardMedia> = {
  findImages: jest.fn(),
  saveImage: jest.fn(),
  resolveRedirect: jest.fn(),
  deleteFiles: jest.fn(),
}

describe('MoodBoardService', () => {
  let service: MoodBoardService

  beforeEach(() => {
    resetMocks()
    media.findImages.mockReset().mockResolvedValue([])
    media.saveImage.mockReset().mockResolvedValue(null)
    media.resolveRedirect.mockReset().mockResolvedValue(null)
    media.deleteFiles.mockReset().mockResolvedValue(undefined)
    service = new MoodBoardService(new MoodBoardRepository(), media)
  })

  describe('access', () => {
    it('should show the board to a member such as the planner', async () => {
      mockFindItems.mockResolvedValue([mockMoodBoardItem])

      expect(await service.getBoard(member, WEDDING)).toEqual({
        items: [mockMoodBoardItem],
        currentUserId: 'user-1',
        canEdit: true,
      })
    })

    it('should show the board to a viewer as read-only', async () => {
      mockFindItems.mockResolvedValue([mockMoodBoardItem])

      expect(await service.getBoard(contextFor('viewer'), WEDDING)).toEqual({
        items: [mockMoodBoardItem],
        currentUserId: 'user-1',
        canEdit: false,
      })
    })

    it('should not let a viewer change the board', async () => {
      const viewer = contextFor('viewer')
      const url = `${BLOB}/mood-boards/${WEDDING}/a.jpg`
      const forbidden = { code: 'FORBIDDEN' }

      await expect(
        service.addImages(viewer, WEDDING, { images: [{ url, name: 'a.jpg' }] })
      ).rejects.toMatchObject(forbidden)
      await expect(
        service.addLink(viewer, WEDDING, 'https://www.pinterest.com/pin/1/')
      ).rejects.toMatchObject(forbidden)
      await expect(
        service.addLinkedImages(viewer, WEDDING, {
          sourceUrl: 'https://blog.example/post',
          imageUrls: ['https://blog.example/a.jpg'],
        })
      ).rejects.toMatchObject(forbidden)
      await expect(
        service.setFeedback(viewer, WEDDING, { itemId: 'item-1', reaction: 'LOVE', note: '' })
      ).rejects.toMatchObject(forbidden)
      await expect(service.deleteItem(viewer, WEDDING, 'item-1')).rejects.toMatchObject(forbidden)

      expect(mockAddItems).not.toHaveBeenCalled()
      expect(mockSaveFeedback).not.toHaveBeenCalled()
      expect(mockDeleteItem).not.toHaveBeenCalled()
      expect(media.findImages).not.toHaveBeenCalled()
      expect(media.saveImage).not.toHaveBeenCalled()
    })

    it('should not show the board to an unknown role', async () => {
      await expect(service.getBoard(contextFor('stranger'), WEDDING)).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
    })
  })

  describe('addImages', () => {
    it('should add uploaded images', async () => {
      const url = `${BLOB}/mood-boards/${WEDDING}/uuid-flowers.jpg`

      await service.addImages(member, WEDDING, { images: [{ url, name: 'flowers.jpg' }] })

      expect(mockAddItems).toHaveBeenCalledWith(WEDDING, [
        { type: 'IMAGE', url, name: 'flowers.jpg' },
      ])
    })

    it.each([
      `${BLOB}/mood-boards/other-wedding/a.jpg`,
      `${BLOB}/mood-boards/${WEDDING}/../other-wedding/a.jpg`,
      `${BLOB}/quote.pdf`,
    ])("should reject a file outside the wedding's own folder: %s", async (url) => {
      await expect(
        service.addImages(member, WEDDING, { images: [{ url, name: 'a.jpg' }] })
      ).rejects.toThrow(ValidationError)
      expect(mockAddItems).not.toHaveBeenCalled()
    })

    it('should stop at the board limit', async () => {
      mockCountItems.mockResolvedValue(MAX_MOOD_BOARD_ITEMS)

      await expect(
        service.addImages(member, WEDDING, {
          images: [{ url: `${BLOB}/mood-boards/${WEDDING}/a.jpg`, name: 'a.jpg' }],
        })
      ).rejects.toThrow(ValidationError)
    })
  })

  describe('addLink', () => {
    it('should add a Pinterest pin without copying its image', async () => {
      const result = await service.addLink(member, WEDDING, 'https://es.pinterest.com/pin/42/?x=1')

      expect(result).toEqual({ kind: 'added' })
      expect(mockAddItems).toHaveBeenCalledWith(WEDDING, [
        { type: 'PINTEREST_PIN', url: 'https://www.pinterest.com/pin/42/' },
      ])
      expect(media.findImages).not.toHaveBeenCalled()
      expect(media.saveImage).not.toHaveBeenCalled()
    })

    it('should add the pin behind a link copied from the Pinterest app', async () => {
      media.resolveRedirect.mockResolvedValue('https://www.pinterest.com/pin/42/sent/?a=b')

      await service.addLink(member, WEDDING, 'https://pin.it/abc')

      expect(mockAddItems).toHaveBeenCalledWith(WEDDING, [
        { type: 'PINTEREST_PIN', url: 'https://www.pinterest.com/pin/42/' },
      ])
    })

    it('should explain when a Pinterest link is not a pin or board', async () => {
      await expect(
        service.addLink(member, WEDDING, 'https://www.pinterest.com/ideas/')
      ).rejects.toThrow(ValidationError)
      expect(media.findImages).not.toHaveBeenCalled()
    })

    it('should not add the same pin twice', async () => {
      mockHasItemWithUrl.mockResolvedValue(true)

      await expect(
        service.addLink(member, WEDDING, 'https://www.pinterest.com/pin/42/')
      ).rejects.toThrow(ConflictError)
    })

    it('should offer the images found on another website', async () => {
      media.findImages.mockResolvedValue(['https://blog.example/a.jpg'])

      expect(await service.addLink(member, WEDDING, 'https://blog.example/post')).toEqual({
        kind: 'choose_images',
        sourceUrl: 'https://blog.example/post',
        imageUrls: ['https://blog.example/a.jpg'],
      })
      expect(mockAddItems).not.toHaveBeenCalled()
    })

    it('should suggest a screenshot when a site shows no images', async () => {
      await expect(
        service.addLink(member, WEDDING, 'https://www.instagram.com/p/abc/')
      ).rejects.toThrow(/screenshot/)
    })
  })

  describe('addLinkedImages', () => {
    const input = {
      sourceUrl: 'https://blog.example/post',
      imageUrls: ['https://blog.example/a.jpg', 'https://blog.example/b.jpg'],
    }

    it('should keep the copies that worked, with their source', async () => {
      const url = `${BLOB}/mood-boards/${WEDDING}/a.jpg`
      media.saveImage.mockResolvedValueOnce({ url, name: 'a.jpg' }).mockResolvedValueOnce(null)

      expect(await service.addLinkedImages(member, WEDDING, input)).toEqual({ added: 1, failed: 1 })
      expect(mockAddItems).toHaveBeenCalledWith(WEDDING, [
        { type: 'IMAGE', url, name: 'a.jpg', sourceUrl: input.sourceUrl },
      ])
    })

    it('should explain when no image could be copied', async () => {
      await expect(service.addLinkedImages(member, WEDDING, input)).rejects.toThrow(/screenshot/)
      expect(mockAddItems).not.toHaveBeenCalled()
    })

    it('should not copy Pinterest images', async () => {
      await expect(
        service.addLinkedImages(member, WEDDING, {
          sourceUrl: 'https://example.com',
          imageUrls: ['https://i.pinimg.com/736x/a.jpg'],
        })
      ).rejects.toThrow(ValidationError)
      expect(media.saveImage).not.toHaveBeenCalled()
    })
  })

  describe('setFeedback', () => {
    it("should save the person's own reaction and note", async () => {
      mockFindItemInWedding.mockResolvedValue(mockMoodBoardItem)

      await service.setFeedback(member, WEDDING, {
        itemId: 'item-1',
        reaction: 'LOVE',
        note: 'The colours',
      })

      expect(mockSaveFeedback).toHaveBeenCalledWith('item-1', 'user-1', {
        reaction: 'LOVE',
        note: 'The colours',
      })
    })

    it('should clear feedback when both parts are empty', async () => {
      mockFindItemInWedding.mockResolvedValue(mockMoodBoardItem)

      await service.setFeedback(member, WEDDING, { itemId: 'item-1', reaction: null, note: '' })

      expect(mockDeleteFeedback).toHaveBeenCalledWith('item-1', 'user-1')
      expect(mockSaveFeedback).not.toHaveBeenCalled()
    })

    it("should not reach another wedding's item", async () => {
      await expect(
        service.setFeedback(member, WEDDING, { itemId: 'other', reaction: 'LOVE', note: '' })
      ).rejects.toThrow(NotFoundError)
      expect(mockSaveFeedback).not.toHaveBeenCalled()
    })
  })

  describe('deleteItem', () => {
    it('should remove an image and its file', async () => {
      mockFindItemInWedding.mockResolvedValue(mockMoodBoardItem)

      await service.deleteItem(member, WEDDING, 'item-1')

      expect(mockDeleteItem).toHaveBeenCalledWith('item-1')
      expect(media.deleteFiles).toHaveBeenCalledWith([mockMoodBoardItem.url])
    })

    it('should remove a pin without touching stored files', async () => {
      mockFindItemInWedding.mockResolvedValue({ ...mockMoodBoardItem, type: 'PINTEREST_PIN' })

      await service.deleteItem(member, WEDDING, 'item-1')

      expect(mockDeleteItem).toHaveBeenCalledWith('item-1')
      expect(media.deleteFiles).not.toHaveBeenCalled()
    })

    it("should not delete another wedding's item", async () => {
      await expect(service.deleteItem(member, WEDDING, 'other')).rejects.toThrow(NotFoundError)
      expect(mockDeleteItem).not.toHaveBeenCalled()
    })
  })
})
