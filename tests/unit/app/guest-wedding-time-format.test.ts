import { formatWeddingTime } from '~/app/utils/helpers'

describe('formatWeddingTime guest-facing compatibility', () => {
  it.each([
    ['7:30 PM', '19:30'],
    ['1:00 PM', '13:00'],
    ['12:00 AM', '00:00'],
    ['12:00 PM', '12:00'],
    ['19:30', '19:30'],
  ])('formats %s with the 24-hour preference as %s', (time, expected) => {
    expect(formatWeddingTime(time, 'TWENTY_FOUR_HOUR')).toBe(expected)
  })

  it('preserves 12-hour preference behavior', () => {
    expect(formatWeddingTime('19:30', 'TWELVE_HOUR')).toBe('7:30 PM')
    expect(formatWeddingTime('7:30 PM', 'TWELVE_HOUR')).toBe('7:30 PM')
  })
})
