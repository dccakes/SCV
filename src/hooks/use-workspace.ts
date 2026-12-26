'use client'

import { toast } from 'sonner'
import { completeWorkspaceSwitch } from '~/components/layout/workspace-boundary'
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
}

export function useWorkspace() {
  const query = api.wedding.getWorkspace.useQuery()
  const workspacesQuery = api.wedding.listMyWorkspaces.useQuery()

  const switchMutation = api.wedding.switchWorkspace.useMutation({
    onSuccess: ({ activeWeddingId }) => {
      if (activeWeddingId) completeWorkspaceSwitch(activeWeddingId)
    },
    onError: (error) => {
      toast.error(
        error.data?.code === 'CONFLICT'
          ? error.message
          : 'Unable to switch weddings. Reload and try again.'
      )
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
