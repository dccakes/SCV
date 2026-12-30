// Events created together can share a timestamp. Break ties consistently for duplicate names.
export const eventCreationOrder = [{ createdAt: 'asc' as const }, { id: 'asc' as const }]

// Onboarding creates "Ceremony". Older weddings may have a separate "Wedding Day".
// With multiple custom names, creation order alone cannot identify the wedding.
export function selectWeddingEvent<T extends { name: string }>(
  events: readonly T[]
): T | undefined {
  if (events.length <= 1) return events[0]
  const primary =
    events.find((event) => event.name.trim().toLowerCase() === 'wedding day') ??
    events.find((event) => event.name.trim().toLowerCase() === 'ceremony')
  if (primary) return primary

  // A couple may rename the ceremony. Don't guess between multiple ceremonies.
  const ceremonies = events.filter((event) => /\sceremony$/i.test(event.name.trim()))
  return ceremonies.length === 1 ? ceremonies[0] : undefined
}
