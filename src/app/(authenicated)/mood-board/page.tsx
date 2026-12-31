import type { Metadata } from 'next'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import { WorkspacePage } from '~/components/layout/workspace-boundary'
import { MoodBoard } from '~/components/mood-board'
import { getRequiredWedding } from '~/server/application/authenticated-route/authenticated-route-data'
import { api } from '~/trpc/server'

export const metadata: Metadata = {
  title: 'Mood Board',
  description: 'Collect and share inspiration for your wedding',
}

export default async function MoodBoardPage() {
  const wedding = await getRequiredWedding()
  const board = await api.moodBoard.get()

  return (
    <WorkspacePage weddingId={wedding.id}>
      <DashboardTopbar title='Mood Board' showManagementActions={false} />
      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:py-8 lg:px-6'>
        <MoodBoard weddingId={wedding.id} initialBoard={board} />
      </main>
    </WorkspacePage>
  )
}
