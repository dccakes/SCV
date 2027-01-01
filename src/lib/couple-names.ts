export type WeddingNameOrder = 'BRIDE_FIRST' | 'GROOM_FIRST'

type CoupleNameInput = {
  brideFirstName?: string | null
  brideLastName?: string | null
  groomFirstName?: string | null
  groomLastName?: string | null
  nameOrder?: WeddingNameOrder | null
}

export function getCoupleNameOrder(wedding: CoupleNameInput) {
  const bride = {
    firstName: wedding.brideFirstName?.trim() ?? '',
    lastName: wedding.brideLastName?.trim() ?? '',
  }
  const groom = {
    firstName: wedding.groomFirstName?.trim() ?? '',
    lastName: wedding.groomLastName?.trim() ?? '',
  }
  return wedding.nameOrder === 'GROOM_FIRST' ? ([groom, bride] as const) : ([bride, groom] as const)
}

export function formatCoupleNames(wedding: CoupleNameInput): string {
  return getCoupleNameOrder(wedding)
    .map(({ firstName }) => firstName)
    .filter(Boolean)
    .join(' & ')
}

export function formatCoupleFullNames(wedding: CoupleNameInput): string[] {
  return getCoupleNameOrder(wedding)
    .map(({ firstName, lastName }) => [firstName, lastName].filter(Boolean).join(' '))
    .filter(Boolean)
}

export function formatCoupleInitials(wedding: CoupleNameInput): string {
  return getCoupleNameOrder(wedding)
    .map(({ firstName }) => firstName[0] ?? '')
    .filter(Boolean)
    .join(' & ')
}
