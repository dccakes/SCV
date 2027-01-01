// Events created together can share a timestamp. Break ties consistently for duplicate names.
export const eventCreationOrder = [{ createdAt: 'asc' as const }, { id: 'asc' as const }]

// Only exact names identify a wedding automatically. Other ceremonies can be
// separate events with their own dates and venues.
const weddingEventNames = [
  ['wedding day', 'día de la boda', 'dia de la boda'],
  ['ceremony', 'ceremonia'],
  [
    'wedding',
    'wedding ceremony',
    'wedding & reception',
    'wedding and reception',
    'boda',
    'nuestra boda',
    'ceremonia de boda',
    'boda y recepción',
    'boda y recepcion',
  ],
]

export function selectWeddingEvent<T extends { name: string; isWeddingEvent?: boolean }>(
  events: readonly T[]
): T | undefined {
  return events.find((event) => event.isWeddingEvent) ?? selectAutomaticWeddingEvent(events)
}

export function selectAutomaticWeddingEvent<T extends { name: string }>(
  events: readonly T[]
): T | undefined {
  if (events.length <= 1) return events[0]

  for (const names of weddingEventNames) {
    const match = events.find((event) => names.includes(event.name.trim().toLowerCase()))
    if (match) return match
  }
  return undefined
}
