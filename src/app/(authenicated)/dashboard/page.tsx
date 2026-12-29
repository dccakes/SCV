import type { Metadata } from 'next'
import DashboardTopbar from '~/components/dashboard/dashboard-topbar'
import PlanningOverview from '~/components/dashboard/planning-overview'
import { WorkspacePage } from '~/components/layout/workspace-boundary'
import { getRequiredDashboardOverview } from '~/server/application/authenticated-route/authenticated-route-data'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Overview of your wedding planning progress',
}

export const dynamic = 'force-dynamic'

export default async function MePage() {
  const dashboardData = await getRequiredDashboardOverview()

  return (
    <WorkspacePage weddingId={dashboardData.weddingId}>
      <DashboardTopbar />
      <main className='min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6 lg:py-6'>
        <PlanningOverview dashboardData={dashboardData} />
      </main>
    </WorkspacePage>
  )
}
