/** The API sends -1 when the wedding has no date or the date has passed. */
export const countdown = (daysRemaining: number): { value: string; label: string } | null => {
  if (daysRemaining < 0) return null
  if (daysRemaining === 0) return { value: 'Today', label: 'is the day' }
  return { value: String(daysRemaining), label: daysRemaining === 1 ? 'day to go' : 'days to go' }
}

/** Dates are calendar days stored as UTC midnight, so they must be read in UTC. */
export const formatEventDate = (date: Date | null): string =>
  date
    ? date.toLocaleDateString('en-US', {
        timeZone: 'UTC',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Date to be decided'
