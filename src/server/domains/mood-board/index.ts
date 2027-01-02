/**
 * Mood Board Domain - service wiring
 */

import { moodBoardMedia } from '~/server/domains/mood-board/mood-board.media'
import { MoodBoardRepository } from '~/server/domains/mood-board/mood-board.repository'
import { MoodBoardService } from '~/server/domains/mood-board/mood-board.service'
import { db } from '~/server/infrastructure/database'

export const moodBoardService = new MoodBoardService(new MoodBoardRepository(db), moodBoardMedia)
