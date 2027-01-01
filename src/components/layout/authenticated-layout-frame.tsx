import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { formatCoupleNames } from '~/app/utils/helpers'
import AuthenticatedAppShell from '~/components/layout/authenticated-app-shell'
import { WorkspaceBoundary } from '~/components/layout/workspace-boundary'
import { auth } from '~/lib/auth'
import { getUserFirstName, getUserInitials } from '~/lib/user-display'
import { isAccessError } from '~/server/authz/auth-error-helpers'
import { api } from '~/trpc/server'

type AuthenticatedLayoutFrameProps = {
  children: ReactNode
  showEttaPanel?: boolean
}

export async function AuthenticatedLayoutFrame(props: Readonly<AuthenticatedLayoutFrameProps>) {
  const { children, showEttaPanel = false } = props
  const session = await auth.api.getSession({
    headers: await headers(),
  })
  const userId = session?.user?.id ?? null
  if (!userId) {
    redirect('/auth/sign-in')
  }

  // Share the request-scoped tRPC context used to render the page.
  const { weddingId, capabilities } = await api.wedding.getWorkspace()
  if (!weddingId || !capabilities.canViewPlanning) redirect('/')

  const { canEditPlanning } = capabilities
  // Etta's tools are overwhelmingly write actions, so viewers don't get the panel.
  const ettaPanelVisible = showEttaPanel && canEditPlanning

  let coupleName: string | undefined
  let weddingDate: string | undefined
  let weddingLocation: string | undefined
  try {
    const details = await api.wedding.getDetails()
    coupleName = details ? formatCoupleNames(details) || undefined : undefined
    weddingDate = details?.weddingDate
      ? new Date(details.weddingDate).toLocaleDateString('en-us', {
          timeZone: 'UTC',
          weekday: 'long',
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : undefined
    weddingLocation = details?.weddingLocation?.trim() || undefined
  } catch (error) {
    if (!isAccessError(error)) {
      throw error
    }
  }
  const isEttaConfigured = Boolean(process.env.AI_GATEWAY_API_KEY)
  const currentUserFirstName = getUserFirstName(session?.user?.name, session?.user?.email)
  const currentUserInitials = getUserInitials(session?.user?.name, session?.user?.email)

  return (
    <WorkspaceBoundary weddingId={weddingId}>
      <AuthenticatedAppShell
        coupleName={coupleName}
        currentUserFirstName={currentUserFirstName}
        currentUserInitials={currentUserInitials}
        weddingDate={weddingDate}
        weddingLocation={weddingLocation}
        showEttaPanel={ettaPanelVisible}
        canEditPlanning={canEditPlanning}
        weddingId={weddingId}
        isEttaConfigured={isEttaConfigured}
      >
        {children}
      </AuthenticatedAppShell>
    </WorkspaceBoundary>
  )
}
