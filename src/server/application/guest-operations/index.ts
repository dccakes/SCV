import { GuestOperationsRepository } from '~/server/application/guest-operations/guest-operations.repository'
import { GuestOperationsService } from '~/server/application/guest-operations/guest-operations.service'
import { householdManagementService } from '~/server/application/household-management'
import { db } from '~/server/infrastructure/database'

export const guestOperationsService = new GuestOperationsService(
  new GuestOperationsRepository(db, db),
  householdManagementService
)

export { GuestOperationsService } from '~/server/application/guest-operations/guest-operations.service'
