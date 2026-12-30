import { provisionEtta } from '~/lib/etta/provision'
import type { EttaActorType, EttaContext } from '~/lib/etta/types'
import type { AuthzContext } from '~/server/authz/authorization.types'
import { db } from '~/server/db'

export async function resolveEttaContext(params: {
  actor: EttaActorType
  weddingId: string
  guestId?: number
  authz?: AuthzContext
}): Promise<EttaContext> {
  const { actor, weddingId, guestId, authz } = params
  const isPlanner = actor !== 'guest'

  // Single parallel batch — concierge skips planner-only queries
  const [ettaActor, wedding, guestCount, events, vendorCount, pendingSuggestionCount, memories] =
    await Promise.all([
      db.ettaActor.findUnique({ where: { weddingId } }),
      db.wedding.findUnique({ where: { id: weddingId } }),
      db.guest.count({ where: { weddingId } }),
      db.event.findMany({
        where: { weddingId },
        select: { id: true, name: true, date: true },
        orderBy: { createdAt: 'asc' },
      }),
      isPlanner ? db.vendor.count({ where: { weddingId } }) : 0,
      isPlanner ? db.ettaSuggestion.count({ where: { weddingId, status: 'pending' } }) : 0,
      isPlanner
        ? db.ettaMemory.findMany({
            where: { weddingId },
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: { content: true },
          })
        : [],
    ])

  if (!wedding) {
    throw new Error(`Wedding ${weddingId} not found`)
  }

  const resolvedEttaActor = ettaActor ?? (await provisionEtta(weddingId))

  return {
    weddingId,
    ettaActorId: resolvedEttaActor.id,
    actor,
    guestId,
    authz,
    wedding: {
      groomFirstName: wedding.groomFirstName,
      groomLastName: wedding.groomLastName,
      brideFirstName: wedding.brideFirstName,
      brideLastName: wedding.brideLastName,
      nameOrder: wedding.nameOrder,
    },
    guestCount,
    eventCount: events.length,
    events: events.map(({ id, name, date }) => ({
      id,
      name,
      date: date?.toISOString().slice(0, 10) ?? null,
    })),
    vendorCount,
    pendingSuggestionCount,
    recentMemories: memories.map((m) => m.content),
  }
}
