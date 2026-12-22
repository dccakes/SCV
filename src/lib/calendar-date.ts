import { format, parse } from 'date-fns'

/**
 * Event dates are calendar days: a `@db.Date` column, read back as midnight UTC. Date pickers work
 * in the browser's timezone, so convert through `yyyy-MM-dd` or the day shifts for some users.
 */
const DATE_INPUT_FORMAT = 'yyyy-MM-dd'

/** Day picked in a calendar (local time) → `yyyy-MM-dd`. */
export const localDateToDateInput = (date: Date): string => format(date, DATE_INPUT_FORMAT)

/** Stored event date (midnight UTC) → `yyyy-MM-dd`. */
export const storedDateToDateInput = (date: Date | string): string =>
  new Date(date).toISOString().slice(0, 10)

/** `yyyy-MM-dd` → the same day in local time, for calendars and date-fns formatting. */
export const dateInputToLocalDate = (value: string): Date =>
  parse(value, DATE_INPUT_FORMAT, new Date(0))
