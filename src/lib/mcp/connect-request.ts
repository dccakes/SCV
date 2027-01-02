/** Reads the signed request Better Auth puts in the approval page's address. */

const AUTHORIZE_PATH = '/api/auth/oauth2/authorize'

export function toQuery(params: Record<string, string | string[] | undefined>): URLSearchParams {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value ?? []].flat()) query.append(key, item)
  }
  return query
}

export const isExpired = (query: URLSearchParams): boolean =>
  !query.has('sig') || Number(query.get('exp')) * 1000 < Date.now()

/** Shown so people can tell a genuine request from one that sends their access elsewhere. */
export function describeDestination(redirectUri: string | null): string | null {
  if (!redirectUri || !URL.canParse(redirectUri)) return null
  const { hostname } = new URL(redirectUri)
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    ? 'an app on this computer'
    : hostname
}

/**
 * A client can ask for a fresh sign-in, which Better Auth would keep asking for because it
 * cannot see that our sign-in page already ran. Anyone reaching this point has a session,
 * so restart the request without that part. The approval page still asks them to confirm.
 */
export function getReauthorizeUrl(query: URLSearchParams): string | null {
  const prompts = query.get('prompt')?.split(' ') ?? []
  const remaining = prompts.filter((prompt) => prompt !== 'login' && prompt !== 'create')
  if (remaining.length === prompts.length && !query.has('max_age')) return null

  const next = new URLSearchParams(query)
  for (const key of [...next.keys()]) {
    if (['sig', 'exp', 'max_age', 'prompt'].includes(key) || key.startsWith('ba_')) next.delete(key)
  }
  if (remaining.length > 0) next.set('prompt', remaining.join(' '))
  return `${AUTHORIZE_PATH}?${next}`
}
