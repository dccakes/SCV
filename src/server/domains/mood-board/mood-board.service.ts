/**
 * Mood Board Domain - Service
 */

import { MAX_MOOD_BOARD_ITEMS, moodBoardFolder } from '~/lib/upload-config'
import type { AuthzContext } from '~/server/authz/authorization.types'
import { hasPermission, requirePermission } from '~/server/authz/permission-checker'
import type { MoodBoardRepository } from '~/server/domains/mood-board/mood-board.repository'
import { parsePinterestUrl } from '~/server/domains/mood-board/mood-board.rules'
import type {
  AddLinkResult,
  MoodBoardItem,
  MoodBoardMedia,
  MoodBoardView,
  NewMoodBoardItem,
} from '~/server/domains/mood-board/mood-board.types'
import type {
  AddLinkedImagesInput,
  AddMoodBoardImagesInput,
  SetMoodBoardFeedbackInput,
} from '~/server/domains/mood-board/mood-board.validator'
import { ConflictError, NotFoundError, ValidationError } from '~/server/shared/domain-error'

const SCREENSHOT_HINT = 'Save the image or take a screenshot, then upload it here.'

const isPinterestImage = (url: string): boolean => /(^|\.)pinimg\.com$/.test(new URL(url).hostname)

export class MoodBoardService {
  constructor(
    private repo: MoodBoardRepository,
    private media: MoodBoardMedia
  ) {}

  async getBoard(ctx: AuthzContext, weddingId: string): Promise<MoodBoardView> {
    requirePermission(ctx, { mood_board: ['read'] })
    return {
      items: await this.repo.findItems(weddingId),
      currentUserId: ctx.userId,
      canEdit: hasPermission(ctx, { mood_board: ['update'] }),
    }
  }

  async addImages(
    ctx: AuthzContext,
    weddingId: string,
    { images }: AddMoodBoardImagesInput
  ): Promise<void> {
    requirePermission(ctx, { mood_board: ['update'] })

    // Deleting an item deletes its file, so a board may only hold files from its own folder.
    const folder = `/${moodBoardFolder(weddingId)}`
    if (!images.every(({ url }) => new URL(url).pathname.startsWith(folder))) {
      throw new ValidationError('This file was not uploaded to your mood board')
    }

    await this.addItems(
      weddingId,
      images.map(({ url, name }) => ({ type: 'IMAGE', url, name }))
    )
  }

  /** Pinterest links go straight on the board. Any other page returns its images to choose from. */
  async addLink(ctx: AuthzContext, weddingId: string, url: string): Promise<AddLinkResult> {
    requirePermission(ctx, { mood_board: ['update'] })

    const pinterest = await this.resolvePinterestLink(url)
    if (pinterest) {
      if (await this.repo.hasItemWithUrl(weddingId, pinterest.url)) {
        throw new ConflictError('This is already on your mood board')
      }
      await this.addItems(weddingId, [pinterest])
      return { kind: 'added' }
    }

    const imageUrls = (await this.media.findImages(url)).filter((image) => !isPinterestImage(image))
    if (imageUrls.length === 0) {
      throw new ValidationError(`We couldn't find images at this link. ${SCREENSHOT_HINT}`)
    }
    return { kind: 'choose_images', sourceUrl: url, imageUrls }
  }

  async addLinkedImages(
    ctx: AuthzContext,
    weddingId: string,
    { sourceUrl, imageUrls }: AddLinkedImagesInput
  ): Promise<{ added: number; failed: number }> {
    requirePermission(ctx, { mood_board: ['update'] })
    if (imageUrls.some(isPinterestImage)) {
      throw new ValidationError('Paste the link to the Pinterest pin instead of its image')
    }
    await this.assertRoomFor(weddingId, imageUrls.length)

    const results = await Promise.all(
      imageUrls.map((url) => this.media.saveImage(url, moodBoardFolder(weddingId)))
    )
    const saved = results.filter((result) => result !== null)
    if (saved.length === 0) {
      throw new ValidationError(`This site doesn't let us copy its images. ${SCREENSHOT_HINT}`)
    }

    await this.repo.addItems(
      weddingId,
      saved.map(({ url, name }) => ({ type: 'IMAGE', url, name, sourceUrl }))
    )
    return { added: saved.length, failed: imageUrls.length - saved.length }
  }

  async setFeedback(
    ctx: AuthzContext,
    weddingId: string,
    { itemId, reaction, note }: SetMoodBoardFeedbackInput
  ): Promise<void> {
    requirePermission(ctx, { mood_board: ['update'] })
    await this.getItem(itemId, weddingId)

    if (!reaction && !note) {
      await this.repo.deleteFeedback(itemId, ctx.userId)
      return
    }
    await this.repo.saveFeedback(itemId, ctx.userId, { reaction, note: note || null })
  }

  async deleteItem(ctx: AuthzContext, weddingId: string, itemId: string): Promise<void> {
    requirePermission(ctx, { mood_board: ['update'] })
    const item = await this.getItem(itemId, weddingId)

    await this.repo.deleteItem(itemId)
    if (item.type === 'IMAGE') await this.media.deleteFiles([item.url])
  }

  private async resolvePinterestLink(url: string): Promise<NewMoodBoardItem | null> {
    const link = parsePinterestUrl(url)
    if (!link) return null

    const target =
      link.type === 'SHORT_LINK'
        ? parsePinterestUrl((await this.media.resolveRedirect(link.url)) ?? '')
        : link
    if (target?.type === 'PINTEREST_PIN' || target?.type === 'PINTEREST_BOARD') {
      return { type: target.type, url: target.url }
    }
    throw new ValidationError('Paste a link to a single Pinterest pin or a public board')
  }

  private async addItems(weddingId: string, items: NewMoodBoardItem[]): Promise<void> {
    await this.assertRoomFor(weddingId, items.length)
    await this.repo.addItems(weddingId, items)
  }

  private async assertRoomFor(weddingId: string, count: number): Promise<void> {
    if ((await this.repo.countItems(weddingId)) + count > MAX_MOOD_BOARD_ITEMS) {
      throw new ValidationError(
        `A mood board can hold ${MAX_MOOD_BOARD_ITEMS} items. Remove a few to make room.`
      )
    }
  }

  private async getItem(itemId: string, weddingId: string): Promise<MoodBoardItem> {
    const item = await this.repo.findItemInWedding(itemId, weddingId)
    if (!item) throw new NotFoundError('This item is no longer on your mood board')
    return item
  }
}
