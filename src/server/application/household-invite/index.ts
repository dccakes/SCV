import { HouseholdInviteService } from '~/server/application/household-invite/household-invite.service'
import { db } from '~/server/db'

export const householdInviteService = new HouseholdInviteService(db)
