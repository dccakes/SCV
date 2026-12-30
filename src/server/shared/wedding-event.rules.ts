// Events created together can share a timestamp. Break ties consistently for duplicate names.
export const eventCreationOrder = [{ createdAt: 'asc' as const }, { id: 'asc' as const }]

// Onboarding creates "Ceremony". Older weddings may have a separate "Wedding Day".
// With multiple custom names, creation order alone cannot identify the wedding.
export function selectWeddingEvent<T extends { name: string }>(
  events: readonly T[]
): T | undefined {
  if (events.length <= 1) return events[0]
  return (
    events.find((event) => event.name.trim().toLowerCase() === 'wedding day') ??
    events.find((event) => event.name.trim().toLowerCase() === 'ceremony')
  )
}
