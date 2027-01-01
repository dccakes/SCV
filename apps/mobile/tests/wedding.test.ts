import { countdown, formatEventDate } from '@/lib/wedding'

describe('countdown', () => {
  it.each([
    [120, '120', 'days to go'],
    [1, '1', 'day to go'],
    [0, 'Today', 'is the day'],
  ])('should describe %s days remaining', (days, value, label) => {
    expect(countdown(days)).toEqual({ value, label })
  })

  it('should not count down when there is no date or it has passed', () => {
    expect(countdown(-1)).toBeNull()
  })
})

describe('formatEventDate', () => {
  it('should keep the calendar day whatever the phone time zone is', () => {
    expect(formatEventDate(new Date('2027-06-12T00:00:00.000Z'))).toBe('Sat, Jun 12, 2027')
  })

  it('should say when a date is missing', () => {
    expect(formatEventDate(null)).toBe('Date to be decided')
  })
})
