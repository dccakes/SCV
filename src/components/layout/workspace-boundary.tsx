'use client'

import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { TRPCReactProvider } from '~/trpc/react'

const workspaceEvent = 'active-wedding'

type WorkspaceState = {
  weddingId: string
  drafts: RefObject<Map<string, string>>
  retire: () => void
}
const WorkspaceContext = createContext<WorkspaceState | null>(null)

// Each mounted editor owns its entry. Saving one section must leave other drafts intact.
export function useWorkspaceDraft(text: string | null) {
  const drafts = useContext(WorkspaceContext)?.drafts
  const id = useId()
  useLayoutEffect(() => {
    if (!drafts || text === null) return
    const entries = drafts.current
    entries.set(id, text)
    return () => {
      entries.delete(id)
    }
  }, [drafts, id, text])
}

export function useConfirmWorkspaceSwitch() {
  const drafts = useContext(WorkspaceContext)?.drafts
  return () =>
    !drafts?.current.size || window.confirm('Discard unsaved website edits and switch weddings?')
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

export function WorkspaceBoundary(props: WorkspaceProps) {
  return <WorkspaceSession key={props.weddingId} {...props} />
}

function WorkspaceSession({ weddingId, children }: WorkspaceProps) {
  const drafts = useRef(new Map<string, string>())
  const [stale, setStale] = useState<string[] | null>(null)
  const retire = useCallback(() => {
    const snapshot = Array.from(drafts.current.values())
    setStale((current) => current ?? snapshot)
  }, [])
  const workspace = useMemo(() => ({ weddingId, drafts, retire }), [weddingId, retire])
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

  if (stale) {
    return (
      <main className='mx-auto max-w-lg p-6'>
        <p role='status'>Your active wedding changed.</p>
        {stale.length > 0 && (
          <>
            <p>Copy your unsaved website text before leaving this page.</p>
            <pre className='my-4 whitespace-pre-wrap break-words'>{stale.join('\n\n')}</pre>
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
      <TRPCReactProvider weddingId={weddingId}>{children}</TRPCReactProvider>
    </WorkspaceContext.Provider>
  )
}
