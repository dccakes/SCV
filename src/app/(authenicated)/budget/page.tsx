import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import BudgetOverview from '~/components/budget'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import { WorkspacePage } from '~/components/layout/workspace-boundary'
import { getRequiredWedding } from '~/server/application/authenticated-route/authenticated-route-data'
import { api } from '~/trpc/server'

export const metadata: Metadata = {
  title: 'Budget',
  description: 'Track your wedding budget, spend, and refundable deposits',
}

export default async function BudgetPage() {
  const wedding = await getRequiredWedding()

  let overview: Awaited<ReturnType<typeof api.budget.getOverview>>

  try {
    overview = await api.budget.getOverview()
  } catch {
    redirect('/')
  }

  if (overview === null) {
    redirect('/')
  }

  return (
    <WorkspacePage weddingId={wedding.id}>
      <DashboardTopbar title='Budget' showManagementActions={false} />
      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6'>
        <BudgetOverview initialOverview={overview} />
      </main>
    </WorkspacePage>
  )
}
