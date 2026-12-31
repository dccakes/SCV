import { CircleHelp, Heart, type LucideIcon, ThumbsDown } from 'lucide-react'
import type { MoodBoardReaction } from '~/server/domains/mood-board/mood-board.types'

export const REACTIONS: Readonly<Record<MoodBoardReaction, { label: string; icon: LucideIcon }>> = {
  LOVE: { label: 'Love it', icon: Heart },
  UNSURE: { label: 'Unsure', icon: CircleHelp },
  DISLIKE: { label: 'Not for us', icon: ThumbsDown },
}
