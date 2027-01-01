import type { UIMessage } from 'ai'

type Part = UIMessage['parts'][number]

/** Vercel rejects request bodies over 4.5 MB, and every turn resends the whole conversation. */
export const MAX_PHOTO_CHARS = 3_500_000

/** Keeps the newest photos that fit in `maxChars` and leaves a text marker for older ones. */
export const keepRecentPhotos = (
  messages: readonly UIMessage[],
  maxChars: number = MAX_PHOTO_CHARS
): UIMessage[] => {
  const newestFirst = [...messages].reverse()
  const { kept } = newestFirst.reduce<{ used: number; kept: UIMessage[] }>(
    (state, message) => {
      const size = message.parts.reduce(
        (total, part) => total + (part.type === 'file' ? part.url.length : 0),
        0
      )
      const used = state.used + size
      const parts =
        used <= maxChars
          ? message.parts
          : message.parts.map(
              (part): Part =>
                part.type === 'file' ? { type: 'text', text: '[Photo shared earlier]' } : part
            )
      return { used, kept: [{ ...message, parts }, ...state.kept] }
    },
    { used: 0, kept: [] }
  )
  return kept
}

const readString = (value: unknown, key: string): string | null => {
  if (typeof value !== 'object' || value === null || !(key in value)) return null
  const field = (value as Record<string, unknown>)[key]
  return typeof field === 'string' ? field : null
}

export type Suggestion = { id: string; summary: string }

/** Etta's tools return a `suggestionId` when something needs the couple's approval. */
export const getSuggestion = (part: Part): Suggestion | null => {
  if (!('state' in part) || part.state !== 'output-available' || !('output' in part)) return null
  const id = readString(part.output, 'suggestionId')
  if (!id) return null
  return {
    id,
    summary:
      readString(part.input, 'summary') ??
      readString(part.output, 'message') ??
      'Etta has a suggestion for you',
  }
}

export type ReplyBlock = {
  /** Stable while a reply streams in, because text is only ever added at the end. */
  id: string
  kind: 'heading' | 'item' | 'text'
  marker: string
  spans: Array<{ id: string; text: string; bold: boolean }>
}

const toSpans = (line: string): ReplyBlock['spans'] =>
  line
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((piece, index) => {
      const bold = /^\*\*[^*]+\*\*$/.test(piece)
      return { id: `span-${index}`, text: bold ? piece.slice(2, -2) : piece, bold }
    })

/** The small part of markdown Etta uses in chat: headings, lists and bold. */
export const parseReply = (text: string): ReplyBlock[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const id = `line-${index}`
      const heading = line.match(/^#{1,6}\s+(.*)$/)
      if (heading?.[1]) return { id, kind: 'heading', marker: '', spans: toSpans(heading[1]) }
      const item = line.match(/^([-*•]|\d+\.)\s+(.*)$/)
      if (item?.[1] && item[2]) {
        const marker = /\d/.test(item[1]) ? item[1] : '•'
        return { id, kind: 'item', marker, spans: toSpans(item[2]) }
      }
      return { id, kind: 'text', marker: '', spans: toSpans(line) }
    })
