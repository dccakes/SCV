/**
 * Pure helpers behind the event page: dates, ordering and the short summaries
 * shown on each section card.
 */

const NEXT_TASK_COUNT = 3

const DATE_FORMATS = {
  long: { year: 'numeric', month: 'long', day: 'numeric' },
  short: { weekday: 'short', month: 'short', day: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

/**
 * Event dates are calendar days stored at UTC midnight, so they are formatted
 * in UTC. Local time would show the day before anywhere west of Greenwich.
 */
export function formatEventDate(date: Date | null, style: keyof typeof DATE_FORMATS): string {
  if (!date) return 'Date not set'
  return new Intl.DateTimeFormat('en-US', { ...DATE_FORMATS[style], timeZone: 'UTC' }).format(
    new Date(date)
  )
}

export function sortEventsByDate<T extends { date: Date | null }>(events: readonly T[]): T[] {
  return [...events].sort((a, b) => {
    if (a.date === null && b.date === null) return 0
    if (a.date === null) return 1
    if (b.date === null) return -1
    return new Date(a.date).getTime() - new Date(b.date).getTime()
  })
}

export type EventTaskSummary = {
  total: number
  completed: number
  next: Array<{ id: string; title: string }>
}

type TaskLike = { id: string; title: string; completed: boolean }

/** Expects tasks in the order the checklist shows them. */
export function summarizeEventTasks(tasks: readonly TaskLike[]): EventTaskSummary {
  const open = tasks.filter((task) => !task.completed)
  return {
    total: tasks.length,
    completed: tasks.length - open.length,
    next: open.slice(0, NEXT_TASK_COUNT).map(({ id, title }) => ({ id, title })),
  }
}

export type EventSeatingSummary = {
  tables: number
  seated: number
  guests: number
}

type SeatingChartLike = {
  tables: readonly unknown[]
  households: ReadonlyArray<{ guests: ReadonlyArray<{ tableId: string | null }> }>
}

export function summarizeEventSeating(chart: SeatingChartLike): EventSeatingSummary {
  const guests = chart.households.flatMap((household) => household.guests)
  return {
    tables: chart.tables.length,
    seated: guests.filter((guest) => guest.tableId !== null).length,
    guests: guests.length,
  }
}
