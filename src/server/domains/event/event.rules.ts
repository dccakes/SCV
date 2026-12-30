// Event dates represent calendar days. Start and end times are stored separately.
export function toEventDate(date: string | undefined): Date | undefined {
  if (!date) return undefined
  const [calendarDay] = date.split('T', 1)
  return new Date(`${calendarDay}T00:00:00.000Z`)
}
