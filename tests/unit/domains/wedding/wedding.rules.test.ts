import { selectWeddingEvent } from '~/server/shared/wedding-event.rules'

describe('selectWeddingEvent', () => {
  it('prefers the explicit Wedding Day over a separate ceremony', () => {
    const wedding = { name: 'Wedding Day' }
    expect(selectWeddingEvent([{ name: 'Ceremony' }, wedding])).toEqual(wedding)
  })

  it('should recognize a single named ceremony among other events', () => {
    const ceremony = { name: 'Swamp Ceremony' }
    const events = [{ name: 'Welcome Feast' }, ceremony, { name: 'Morning-After Breakfast' }]
    expect(selectWeddingEvent(events)).toBe(ceremony)
  })

  it('should prefer an exact Ceremony over a named ceremony', () => {
    const ceremony = { name: 'Ceremony' }
    expect(selectWeddingEvent([{ name: 'Tea Ceremony' }, ceremony])).toBe(ceremony)
  })

  it('should leave multiple named ceremonies ambiguous', () => {
    const events = [{ name: 'Civil Ceremony' }, { name: 'Religious Ceremony' }]
    expect(selectWeddingEvent(events)).toBeUndefined()
  })

  it('should not select ceremony-related activities as the wedding', () => {
    const events = [{ name: 'Ceremony Rehearsal' }, { name: 'Post-Ceremony' }]
    expect(selectWeddingEvent(events)).toBeUndefined()
  })

  it('keeps a single custom event when the couple renames it', () => {
    const wedding = { name: 'Nuestra boda' }
    expect(selectWeddingEvent([wedding])).toEqual(wedding)
  })

  it('does not label an unrelated event as the wedding when the schedule is ambiguous', () => {
    expect(selectWeddingEvent([{ name: 'Welcome Dinner' }, { name: 'Brunch' }])).toBeUndefined()
  })
})
