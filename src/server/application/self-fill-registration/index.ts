/**
 * Self-Fill Registration Application Service - Barrel Export
 *
 * Orchestrates cross-domain guest self-registration.
 * Token management lives in ~/server/domains/self-fill.
 */

import { SelfFillRegistrationService } from '~/server/application/self-fill-registration/self-fill-registration.service'
import { SelfFillRepository } from '~/server/domains/self-fill/self-fill.repository'
import { db } from '~/server/infrastructure/database'
import { runInTransaction } from '~/server/infrastructure/transaction'

export const selfFillRegistrationService = new SelfFillRegistrationService(
  runInTransaction,
  new SelfFillRepository(db)
)

export { SelfFillRegistrationService } from '~/server/application/self-fill-registration/self-fill-registration.service'
