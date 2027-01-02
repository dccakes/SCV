/**
 * Mood Board Domain - Types
 */

export const MOOD_BOARD_REACTIONS = ['LOVE', 'UNSURE', 'DISLIKE'] as const
export type MoodBoardReaction = (typeof MOOD_BOARD_REACTIONS)[number]

export type MoodBoardItemType = 'IMAGE' | 'PINTEREST_PIN' | 'PINTEREST_BOARD'

export type MoodBoardFeedback = {
  userId: string
  authorName: string
  reaction: MoodBoardReaction | null
  note: string | null
}

export type MoodBoardItem = {
  id: string
  type: MoodBoardItemType
  url: string
  name: string | null
  sourceUrl: string | null
  createdAt: Date
  feedback: MoodBoardFeedback[]
}

export type MoodBoardView = {
  items: MoodBoardItem[]
  currentUserId: string
  canEdit: boolean
}

export type NewMoodBoardItem = {
  type: MoodBoardItemType
  url: string
  name?: string
  sourceUrl?: string
}

export type AddLinkResult =
  | { kind: 'added' }
  | { kind: 'choose_images'; sourceUrl: string; imageUrls: string[] }

/** Files and remote pages, behind an interface so the service holds only rules. */
export type MoodBoardMedia = {
  findImages: (pageUrl: string) => Promise<string[]>
  /** Saves a copy of a remote image. Null when the site refuses or it is not a usable image. */
  saveImage: (imageUrl: string, folder: string) => Promise<{ url: string; name: string } | null>
  resolveRedirect: (url: string) => Promise<string | null>
  deleteFiles: (urls: string[]) => Promise<void>
}
