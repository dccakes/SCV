import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'

import type { Photo } from '@/lib/photos'

export type EttaDraft = { text: string; photos: Photo[] }

type DraftContextValue = {
  draft: EttaDraft
  setDraft: (update: (current: EttaDraft) => EttaDraft) => void
}

export const EMPTY_DRAFT: EttaDraft = { text: '', photos: [] }

const DraftContext = createContext<DraftContextValue | null>(null)

/** The unsent message to Etta, so other screens and other apps can start one. */
export function DraftProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const value = useMemo(() => ({ draft, setDraft }), [draft])
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>
}

export const useDraft = (): DraftContextValue => {
  const value = useContext(DraftContext)
  if (!value) throw new Error('useDraft must be used inside DraftProvider')
  return value
}
