/**
 * Mood Board Domain - Pure rules
 */

export type PinterestLink =
  | { type: 'PINTEREST_PIN' | 'PINTEREST_BOARD' | 'SHORT_LINK'; url: string }
  | { type: 'UNSUPPORTED' }

const PINTEREST_HOST = /^(?:[a-z0-9-]+\.)?pinterest\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/

// First path segments that are Pinterest pages, not people
const PINTEREST_PAGES = new Set([
  '_',
  'about',
  'business',
  'categories',
  'explore',
  'ideas',
  'pin',
  'search',
  'settings',
  'today',
])

/**
 * Reads a Pinterest address. Null means the link is not from Pinterest; UNSUPPORTED means it is,
 * but does not lead to one pin or board.
 */
export function parsePinterestUrl(rawUrl: string): PinterestLink | null {
  if (!URL.canParse(rawUrl)) return null
  const url = new URL(rawUrl)
  const segments = url.pathname.split('/').filter(Boolean)

  if (url.hostname === 'pin.it' && segments[0]) {
    return { type: 'SHORT_LINK', url: `https://pin.it/${segments[0]}` }
  }
  if (!PINTEREST_HOST.test(url.hostname)) return null

  const [first, second] = segments
  if (!first || !second) return { type: 'UNSUPPORTED' }

  if (first === 'pin') {
    const pinId = second.match(/(?:^|--)(\d+)$/)?.[1]
    return pinId
      ? { type: 'PINTEREST_PIN', url: `https://www.pinterest.com/pin/${pinId}/` }
      : { type: 'UNSUPPORTED' }
  }
  if (PINTEREST_PAGES.has(first) || second.startsWith('_')) return { type: 'UNSUPPORTED' }
  return { type: 'PINTEREST_BOARD', url: `https://www.pinterest.com/${first}/${second}/` }
}

/** The embed address for a stored pin URL, or null if it is not a pin. */
export function getPinEmbedUrl(pinUrl: string): string | null {
  const pinId = pinUrl.match(/\/pin\/(\d+)\/$/)?.[1]
  return pinId ? `https://assets.pinterest.com/ext/embed.html?id=${pinId}` : null
}
