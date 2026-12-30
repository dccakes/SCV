import { DashboardGate } from '@/components/dashboard-gate'
import { EttaChat } from '@/components/etta-chat'

export default function EttaScreen() {
  // Keyed by wedding: a conversation must never continue against a different wedding.
  return (
    <DashboardGate>
      {(dashboard) => <EttaChat key={dashboard.weddingId} dashboard={dashboard} />}
    </DashboardGate>
  )
}
