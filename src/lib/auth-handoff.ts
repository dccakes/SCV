export const AUTH_HANDOFF_PARAMS = ['redirectTo', 'callbackUrl'] as const
export type AuthHandoff = Partial<Record<(typeof AUTH_HANDOFF_PARAMS)[number], string>>
export type AuthSearchParams = Record<string, string | string[] | undefined>

export function firstValue(value: AuthSearchParams[string]) {
  return Array.isArray(value) ? value[0] : value
}

function localDestination(target?: string) {
  if (!target?.startsWith('/') || target.startsWith('//')) return
  try {
    const url = new URL(target, 'https://internal.invalid')
    if (url.origin !== 'https://internal.invalid' || url.pathname.startsWith('//')) return
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return
  }
}

export function authHandoff(params: AuthSearchParams): AuthHandoff {
  const handoff: AuthHandoff = {}
  for (const key of AUTH_HANDOFF_PARAMS) {
    const value = localDestination(firstValue(params[key]))
    if (value) handoff[key] = value
  }
  return handoff
}

export function authDestination({ redirectTo, callbackUrl }: AuthHandoff) {
  return localDestination(redirectTo || callbackUrl) ?? '/'
}

export function authHref(path: string, handoff: AuthHandoff) {
  const query = new URLSearchParams(handoff).toString()
  return query ? `${path}?${query}` : path
}
