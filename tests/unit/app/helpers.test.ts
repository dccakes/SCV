import { formatDateStandard } from '~/app/utils/helpers'

describe('formatDateStandard', () => {
  const originalTimezone = process.env.TZ

  afterEach(() => {
    if (originalTimezone === undefined) {
      delete process.env.TZ
    } else {
      process.env.TZ = originalTimezone
    }
  })

  it('preserves a UTC date-only value in a timezone west of UTC', () => {
    process.env.TZ = 'America/Los_Angeles'

    expect(formatDateStandard(new Date('2025-06-15T00:00:00.000Z'))).toBe('June 15, 2025')
  })
})
