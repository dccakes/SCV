import { formatDateNumber, formatDateStandard } from '~/app/utils/helpers'
import {
  dateInputToLocalDate,
  localDateToDateInput,
  storedDateToDateInput,
} from '~/lib/calendar-date'

// Event dates live in a `@db.Date` column and are read back as midnight UTC.
const storedDate = new Date('2027-06-13T00:00:00.000Z')

describe('calendar dates', () => {
  it('sends the day picked in a calendar, whatever the timezone', () => {
    expect(localDateToDateInput(new Date(2027, 5, 13))).toBe('2027-06-13')
    expect(localDateToDateInput(new Date(2027, 5, 13, 23, 59))).toBe('2027-06-13')
  })

  it('reads a stored date back as the same day', () => {
    expect(storedDateToDateInput(storedDate)).toBe('2027-06-13')
    expect(storedDateToDateInput('2027-06-13T00:00:00.000Z')).toBe('2027-06-13')
  })

  it('selects the same day in a calendar', () => {
    const local = dateInputToLocalDate('2027-06-13')
    expect([local.getFullYear(), local.getMonth(), local.getDate()]).toEqual([2027, 5, 13])
  })

  it('formats a stored date as the day the couple entered', () => {
    expect(formatDateStandard(storedDate)).toBe('June 13, 2027')
    expect(formatDateNumber(storedDate)).toBe('06.13.2027')
  })
})
