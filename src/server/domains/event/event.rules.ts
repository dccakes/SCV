// The default event is editable and the schema has no primary-event flag.
// Prefer a named ceremony over other festivities, then keep the site's event order.
export function findWeddingEvent<T extends { name: string; date: Date | null }>(
  events: readonly T[]
): T | undefined {
  return (
    events.find((event) => event.name === 'Wedding Day') ??
    events.find((event) => /\b(ceremony|ceremonia)\b/i.test(event.name)) ??
    events.find((event) => event.date != null) ??
    events[0]
  )
}
