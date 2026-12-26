'use client'

import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { TRPCReactProvider } from '~/trpc/react'

const workspaceEvent = 'active-wedding'

// Keep unsaved copy in memory only, outside the subtree that is discarded on a switch.
const WorkspaceDraft = createContext<RefObject<string | null> | null>(null)

export function useWorkspaceDraft(text: string | null) {
  const draft = useContext(WorkspaceDraft)
  useEffect(() => {
    if (!draft) return
    draft.current = text
    return () => {
      draft.current = null
    }
  }, [draft, text])
}

export function useConfirmWorkspaceSwitch() {
  const draft = useContext(WorkspaceDraft)
  return () =>
    !draft?.current || window.confirm('Discard unsaved website edits and switch weddings?')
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
  const draft = useRef<string | null>(null)
  const [stale, setStale] = useState<{ draft: string | null } | null>(null)
  useEffect(() => {
    const onChange = (event: Event) => {
      if (event instanceof CustomEvent && event.detail !== weddingId)
        setStale((current) => current ?? { draft: draft.current })
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === workspaceEvent && event.newValue && event.newValue !== weddingId)
        setStale((current) => current ?? { draft: draft.current })
    }
    window.addEventListener(workspaceEvent, onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(workspaceEvent, onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [weddingId])

  if (stale) {
    return (
      <main className='mx-auto max-w-lg p-6'>
        <p role='status'>Your active wedding changed.</p>
        {stale.draft && (
          <>
            <p>Copy your unsaved website text before leaving this page.</p>
            <pre className='my-4 whitespace-pre-wrap break-words'>{stale.draft}</pre>
          </>
        )}
        <a className='underline' href='/dashboard'>
          Open the active wedding
        </a>
      </main>
    )
  }
  return (
    <WorkspaceDraft.Provider value={draft}>
      <TRPCReactProvider weddingId={weddingId}>{children}</TRPCReactProvider>
    </WorkspaceDraft.Provider>
  )
}
