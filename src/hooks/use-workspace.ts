'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { completeWorkspaceSwitch, useRetireWorkspace } from '~/components/layout/workspace-boundary'
import { api } from '~/trpc/react'

const fallbackWorkspace = {
  organizationId: null,
  weddingId: null,
  role: null,
  capabilities: {
    canInviteMembers: false,
    canManageMembers: false,
    canSendInvites: false,
    canViewPlanning: false,
  },
  enabledAddOns: [] as string[],
}

const scopeQueryOptions = {
  retry: (failures: number, error: { data?: { code: string } | null }) =>
    error.data?.code !== 'CONFLICT' && failures < 3,
}

export function useWorkspace() {
  const retire = useRetireWorkspace()
  const query = api.wedding.getWorkspace.useQuery(undefined, scopeQueryOptions)
  const workspacesQuery = api.wedding.listMyWorkspaces.useQuery(undefined, scopeQueryOptions)

  // Mount and focus checks recover a tab that missed the transient switch notification.
  const stale =
    query.error?.data?.code === 'CONFLICT' || workspacesQuery.error?.data?.code === 'CONFLICT'
  useEffect(() => {
    if (stale) retire?.()
  }, [retire, stale])

  const switchMutation = api.wedding.switchWorkspace.useMutation({
    onSuccess: ({ activeWeddingId }) => {
      if (activeWeddingId) completeWorkspaceSwitch(activeWeddingId)
    },
    onError: (error) => {
      if (error.data?.code === 'CONFLICT') {
        retire?.()
        return
      }
      // A network failure may have hidden a successful commit.
      void query.refetch()
      toast.error('Unable to switch weddings. Reload and try again.')
    },
  })

  return {
    ...query,
    workspace: query.data ?? fallbackWorkspace,
    workspaces: workspacesQuery.data ?? [],
    workspacesLoading: workspacesQuery.isLoading,
    switchWorkspace: switchMutation.mutate,
    isSwitchingWorkspace: switchMutation.isPending,
  }
}
