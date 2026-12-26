import { HouseholdInviteService } from '~/server/application/household-invite/household-invite.service'
import { HouseholdRepository } from '~/server/domains/household/household.repository'
import { WebsiteRepository } from '~/server/domains/website/website.repository'
import { db } from '~/server/infrastructure/database'
import { runInTransaction } from '~/server/infrastructure/transaction'

export const householdInviteService = new HouseholdInviteService(
  new HouseholdRepository(db),
  new WebsiteRepository(db),
  runInTransaction
)
