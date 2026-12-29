import { selectWeddingEvent } from '~/server/domains/wedding/wedding.rules'

describe('selectWeddingEvent', () => {
  it('prefers the explicit Wedding Day over a separate ceremony', () => {
    const wedding = { name: 'Wedding Day' }
    expect(selectWeddingEvent([{ name: 'Ceremony' }, wedding])).toEqual(wedding)
  })

  it('keeps a single custom event when the couple renames it', () => {
    const wedding = { name: 'Nuestra boda' }
    expect(selectWeddingEvent([wedding])).toEqual(wedding)
  })

  it('does not label an unrelated event as the wedding when the schedule is ambiguous', () => {
    expect(selectWeddingEvent([{ name: 'Welcome Dinner' }, { name: 'Brunch' }])).toBeUndefined()
  })
})
