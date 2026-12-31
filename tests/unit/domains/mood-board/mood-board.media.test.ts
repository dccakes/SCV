/**
 * @jest-environment node
 */
import { del } from '@vercel/blob'
import { MAX_FILE_SIZE } from '~/lib/upload-config'
import { moodBoardMedia } from '~/server/domains/mood-board/mood-board.media'
import { fetchImageSafely, withSafeResponse } from '~/server/infrastructure/http/safe-fetch'
import { putServerBlob } from '~/server/infrastructure/storage'

jest.mock('@vercel/blob', () => ({ del: jest.fn() }))
jest.mock('~/lib/observability/logger', () => ({ logger: { error: jest.fn() } }))
jest.mock('~/server/infrastructure/http/safe-fetch', () => ({
  fetchImageSafely: jest.fn(),
  withSafeResponse: jest.fn(),
}))
jest.mock('~/server/infrastructure/scraper/website-images', () => ({ fetchPageImages: jest.fn() }))
jest.mock('~/server/infrastructure/storage', () => ({ putServerBlob: jest.fn() }))

const mockDel = del as jest.Mock
const mockFetchImage = fetchImageSafely as jest.Mock
const mockWithResponse = withSafeResponse as jest.Mock
const mockPutBlob = putServerBlob as jest.Mock

const FOLDER = 'weddings/w1/mood-board/'
const STORED_URL = 'https://store.public.blob.vercel-storage.com/stored'
const image = { ok: true, body: Buffer.from('image'), contentType: 'image/jpeg' }

describe('moodBoardMedia', () => {
  beforeEach(() => jest.resetAllMocks())

  describe('saveImage', () => {
    it('should store a copy of the image in the wedding folder and keep its name', async () => {
      mockFetchImage.mockResolvedValue(image)
      mockPutBlob.mockResolvedValue({ url: STORED_URL })

      const saved = await moodBoardMedia.saveImage('https://example.com/a/arch.jpg?w=1', FOLDER)

      expect(saved).toEqual({ url: STORED_URL, name: 'arch.jpg' })
      expect(mockFetchImage).toHaveBeenCalledWith('https://example.com/a/arch.jpg?w=1', {
        maxBytes: MAX_FILE_SIZE,
      })
      expect(mockPutBlob).toHaveBeenCalledWith({
        pathname: expect.stringMatching(/^weddings\/w1\/mood-board\/[\da-f-]{36}$/),
        body: image.body,
        contentType: 'image/jpeg',
      })
    })

    it('should name an image "image" when its address has no file name', async () => {
      mockFetchImage.mockResolvedValue(image)
      mockPutBlob.mockResolvedValue({ url: STORED_URL })

      const saved = await moodBoardMedia.saveImage('https://example.com/', FOLDER)

      expect(saved?.name).toBe('image')
    })

    it('should store nothing when the image cannot be downloaded', async () => {
      mockFetchImage.mockResolvedValue({ ok: false, reason: 'blocked' })

      expect(await moodBoardMedia.saveImage('https://example.com/a.jpg', FOLDER)).toBeNull()
      expect(mockPutBlob).not.toHaveBeenCalled()
    })

    it('should return null when storage fails', async () => {
      mockFetchImage.mockResolvedValue(image)
      mockPutBlob.mockRejectedValue(new Error('storage down'))

      expect(await moodBoardMedia.saveImage('https://example.com/a.jpg', FOLDER)).toBeNull()
    })
  })

  describe('resolveRedirect', () => {
    it('should return the address a short link ends at', async () => {
      mockWithResponse.mockImplementation((_url, read) =>
        read({}, 'https://www.pinterest.com/pin/1/')
      )

      expect(await moodBoardMedia.resolveRedirect('https://pin.it/abc')).toBe(
        'https://www.pinterest.com/pin/1/'
      )
    })

    it('should return null when the link cannot be opened', async () => {
      mockWithResponse.mockRejectedValue(new Error('unreachable'))

      expect(await moodBoardMedia.resolveRedirect('https://pin.it/abc')).toBeNull()
    })
  })

  describe('deleteFiles', () => {
    it('should delete the stored files', async () => {
      await moodBoardMedia.deleteFiles([STORED_URL])

      expect(mockDel).toHaveBeenCalledWith([STORED_URL])
    })

    it('should not fail when storage cannot delete', async () => {
      mockDel.mockRejectedValue(new Error('storage down'))

      await expect(moodBoardMedia.deleteFiles([STORED_URL])).resolves.toBeUndefined()
    })
  })
})
