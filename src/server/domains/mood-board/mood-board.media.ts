/**
 * Mood Board Domain - Files and remote pages
 */

import { randomUUID } from 'node:crypto'
import { del } from '@vercel/blob'
import { logger } from '~/lib/observability/logger'
import { MAX_FILE_SIZE, sanitizeFilename } from '~/lib/upload-config'
import type { MoodBoardMedia } from '~/server/domains/mood-board/mood-board.types'
import { fetchImageSafely, withSafeResponse } from '~/server/infrastructure/http/safe-fetch'
import { fetchPageImages } from '~/server/infrastructure/scraper/website-images'
import { putServerBlob } from '~/server/infrastructure/storage'

export const moodBoardMedia: MoodBoardMedia = {
  findImages: fetchPageImages,

  async saveImage(imageUrl, folder) {
    const image = await fetchImageSafely(imageUrl, { maxBytes: MAX_FILE_SIZE })
    if (!image.ok) return null

    const name = sanitizeFilename(new URL(imageUrl).pathname.split('/').pop() ?? '') || 'image'
    try {
      const { url } = await putServerBlob({
        pathname: `${folder}${randomUUID()}`,
        body: image.body,
        contentType: image.contentType,
      })
      return { url, name: name.slice(0, 255) }
    } catch (error) {
      logger.error('Failed to store a mood board image', {}, error)
      return null
    }
  },

  async resolveRedirect(url) {
    try {
      return await withSafeResponse(url, async (_response, finalUrl) => finalUrl)
    } catch {
      return null
    }
  },

  async deleteFiles(urls) {
    try {
      await del(urls)
    } catch (error) {
      logger.error('Failed to delete mood board files', { 'blob.count': urls.length }, error)
    }
  },
}
