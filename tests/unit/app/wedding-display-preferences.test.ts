import {
  formatCoupleFullNames,
  formatCoupleInitials,
  formatCoupleNames,
  formatWeddingTime,
} from '~/app/utils/helpers'

describe('wedding display preferences', () => {
  const wedding = {
    brideFirstName: 'Alice',
    brideLastName: 'Smith',
    groomFirstName: 'John',
    groomLastName: 'Doe',
  }

  it('defaults couple names to bride-first order', () => {
    expect(formatCoupleNames(wedding)).toBe('Alice & John')
    expect(formatCoupleFullNames(wedding)).toEqual(['Alice Smith', 'John Doe'])
    expect(formatCoupleInitials(wedding)).toBe('A & J')
  })

  it('uses groom-first order when selected', () => {
    const groomFirst = { ...wedding, nameOrder: 'GROOM_FIRST' as const }
    expect(formatCoupleNames(groomFirst)).toBe('John & Alice')
    expect(formatCoupleFullNames(groomFirst)).toEqual(['John Doe', 'Alice Smith'])
    expect(formatCoupleInitials(groomFirst)).toBe('J & A')
  })

  it('trims couple names and omits empty or whitespace-only names', () => {
    expect(
      formatCoupleNames({
        brideFirstName: '  Alice  ',
        groomFirstName: ' John\t',
      })
    ).toBe('Alice & John')
    expect(formatCoupleNames({ brideFirstName: '   ', groomFirstName: ' John ' })).toBe('John')
    expect(formatCoupleNames({ brideFirstName: ' \t ', groomFirstName: '  ' })).toBe('')
    const singleName = { brideFirstName: ' ', groomFirstName: ' John ', groomLastName: ' Doe ' }
    expect(formatCoupleFullNames(singleName)).toEqual(['John Doe'])
    expect(formatCoupleInitials(singleName)).toBe('J')
  })

  it('formats 12-hour times without changing stored time strings', () => {
    expect(formatWeddingTime('00:00', 'TWELVE_HOUR')).toBe('12:00 AM')
    expect(formatWeddingTime('12:30', 'TWELVE_HOUR')).toBe('12:30 PM')
    expect(formatWeddingTime('14:05', 'TWELVE_HOUR')).toBe('2:05 PM')
    expect(formatWeddingTime('14:05', 'TWENTY_FOUR_HOUR')).toBe('14:05')
    expect(formatWeddingTime('14:05')).toBe('14:05')
  })

  it.each([
    ['12:00 AM', '00:00'],
    ['12:30 PM', '12:30'],
    ['2:30 PM', '14:30'],
    ['9:05 am', '09:05'],
    ['11:59 PM', '23:59'],
  ])('displays legacy time %s as %s by default', (stored, expected) => {
    expect(formatWeddingTime(stored)).toBe(expected)
    expect(formatWeddingTime(stored, 'TWENTY_FOUR_HOUR')).toBe(expected)
    expect(formatWeddingTime(stored, 'TWELVE_HOUR')).toBe(stored.toUpperCase())
  })

  it.each([
    'TBD',
    '24:00',
    '13:00 PM',
    '00:30 AM',
    '09:60',
  ])('preserves unrecognized time %s', (time) => {
    expect(formatWeddingTime(time, 'TWELVE_HOUR')).toBe(time)
    expect(formatWeddingTime(time, 'TWENTY_FOUR_HOUR')).toBe(time)
  })
})
