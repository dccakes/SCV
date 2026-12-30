import { selectWeddingEvent } from '~/server/shared/wedding-event.rules'

describe('selectWeddingEvent', () => {
  it('prefers the explicit Wedding Day over a separate ceremony', () => {
    const wedding = { name: 'Wedding Day' }
    expect(selectWeddingEvent([{ name: 'Ceremony' }, wedding])).toEqual(wedding)
  })

  it('should use the couple’s chosen event even when it has a custom name', () => {
    const ceremony = { name: 'Swamp Ceremony', isWeddingEvent: true }
    const events = [{ name: 'Welcome Feast' }, ceremony, { name: 'Morning-After Breakfast' }]
    expect(selectWeddingEvent(events)).toBe(ceremony)
  })

  it('should respect a manual choice over the automatic default', () => {
    const chosen = { name: 'Our vows', isWeddingEvent: true }
    expect(selectWeddingEvent([{ name: 'Wedding Day' }, chosen])).toBe(chosen)
  })

  it.each([
    ['Wedding', 'Tea Ceremony'],
    ['Wedding & Reception', 'Haldi Ceremony'],
    ['Wedding Ceremony', 'Tea Ceremony'],
    ['Nuestra boda', 'Cena de bienvenida'],
    ['Ceremonia', 'Recepción'],
    ['Día de la boda', 'Ceremonia'],
    ['Ceremony', 'Wedding Ceremony'],
  ])('should choose %s over %s in automatic mode', (name, other) => {
    const wedding = { name }
    expect(selectWeddingEvent([{ name: other }, wedding])).toBe(wedding)
  })

  it('should not infer a wedding from a ceremony suffix alone', () => {
    expect(selectWeddingEvent([{ name: 'Tea Ceremony' }, { name: 'Brunch' }])).toBeUndefined()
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
