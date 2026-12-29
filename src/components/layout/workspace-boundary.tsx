'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { TRPCReactProvider } from '~/trpc/react'

const workspaceEvent = 'active-wedding'

type WorkspaceState = {
  weddingId: string
  hasDrafts: boolean
  updateDraft: (id: string, text: string | null) => void
  retire: () => void
}
const WorkspaceContext = createContext<WorkspaceState | null>(null)

// Each mounted editor owns its entry. Saving one section must leave other drafts intact.
export function useWorkspaceDraft(text: string | null) {
  const updateDraft = useContext(WorkspaceContext)?.updateDraft
  const id = useId()
  useLayoutEffect(() => {
    if (!updateDraft || text === null) return
    updateDraft(id, text)
    return () => updateDraft(id, null)
  }, [id, text, updateDraft])
}

export function useConfirmWorkspaceSwitch() {
  const hasDrafts = useContext(WorkspaceContext)?.hasDrafts
  return () => !hasDrafts || window.confirm('Discard unsaved website edits and switch weddings?')
}

export function useRetireWorkspace() {
  return useContext(WorkspaceContext)?.retire
}

// App Router can retain the layout while a new page is fetched under a different session scope.
// Never mount that page's controls, including those that call Better Auth directly.
export function WorkspacePage({ weddingId, children }: WorkspaceProps) {
  const workspace = useContext(WorkspaceContext)
  const mismatch = workspace !== null && workspace.weddingId !== weddingId
  useLayoutEffect(() => {
    if (mismatch) workspace.retire()
  }, [workspace, mismatch])
  return mismatch ? null : children
}

export function completeWorkspaceSwitch(
  weddingId: string,
  navigate: (url: string) => void = (url) => window.location.replace(url)
) {
  // Retire this screen even if navigation is interrupted by an unload prompt.
  window.dispatchEvent(new CustomEvent(workspaceEvent, { detail: weddingId }))
  try {
    localStorage.setItem(workspaceEvent, weddingId)
    // This is a notification. Do not persist an identifier or suppress a repeated switch.
    localStorage.removeItem(workspaceEvent)
  } catch {
    // Storage may be blocked. The server still rejects requests from stale tabs.
  }
  navigate('/dashboard')
}

type WorkspaceProps = Readonly<{ weddingId: string; children: ReactNode }>

export function WorkspaceBoundary({ weddingId, children }: WorkspaceProps) {
  // A late save can refresh the entire layout after a switch. Keep recovery text
  // above the keyed client and freeze it before the old editors unmount.
  const [session, setSession] = useState(() => ({
    weddingId,
    drafts: new Map<string, string>(),
    retired: false,
  }))
  const hasDrafts = session.drafts.size > 0
  if (!session.retired && session.weddingId !== weddingId) {
    setSession({ ...session, weddingId, retired: hasDrafts })
  }

  const updateDraft = useCallback((id: string, text: string | null) => {
    setSession((current) => {
      if (current.retired) return current
      const drafts = new Map(current.drafts)
      if (text === null) drafts.delete(id)
      else drafts.set(id, text)
      return { ...current, drafts }
    })
  }, [])
  const retire = useCallback(() => {
    setSession((current) => (current.retired ? current : { ...current, retired: true }))
  }, [])
  const workspace = useMemo(
    () => ({ weddingId, hasDrafts, updateDraft, retire }),
    [weddingId, hasDrafts, updateDraft, retire]
  )
  useEffect(() => {
    const onChange = (event: Event) => {
      if (event instanceof CustomEvent && event.detail !== weddingId) retire()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === workspaceEvent && event.newValue && event.newValue !== weddingId) retire()
    }
    window.addEventListener(workspaceEvent, onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(workspaceEvent, onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [weddingId, retire])

  if (session.retired) {
    return (
      <main className='mx-auto max-w-lg p-6'>
        <p role='status'>Your active wedding changed.</p>
        {hasDrafts && (
          <>
            <p>Copy your unsaved website text before leaving this page.</p>
            <pre className='my-4 whitespace-pre-wrap break-words'>
              {Array.from(session.drafts.values()).join('\n\n')}
            </pre>
          </>
        )}
        <a className='underline' href='/dashboard'>
          Open the active wedding
        </a>
      </main>
    )
  }
  return (
    <WorkspaceContext.Provider value={workspace}>
      <TRPCReactProvider key={weddingId} weddingId={weddingId}>
        {children}
      </TRPCReactProvider>
    </WorkspaceContext.Provider>
  )
}
