import { getSessionCookie } from 'better-auth/cookies'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { getLocaleFromCountry, type Locale } from '~/lib/locale/locale-detection'
import { POSTHOG_PROXY_PATH } from '~/lib/observability/config'
import { reservedWebsiteRootSegmentsSet } from '~/lib/website/reserved-root-segments'
import { isVoyagePage } from '~/templates/voyage/site'

// PostHog reverse proxy (see rewrites in next.config.js). Middleware runs before
// rewrites, so without this bypass anonymous guests on public wedding sites have
// their analytics, exception, log, and trace uploads redirected to sign-in.
const isPostHogProxyPath = (pathname: string): boolean =>
  pathname === POSTHOG_PROXY_PATH || pathname.startsWith(`${POSTHOG_PROXY_PATH}/`)

// Addresses called by assistants such as Claude, not people. They carry a token instead of a
// session, and need a 401 rather than a redirect to start signing in. They must not be given
// the locale cookie either: Better Auth refuses token requests that have cookies but no
// browser origin, so a client that stores cookies could not refresh its access.
const ASSISTANT_PREFIXES = ['/api/mcp', '/api/auth/oauth2', '/.well-known']

const PUBLIC_PREFIXES = [
  '/auth',
  '/api/auth',
  '/join',
  '/blog',
  '/api/webhooks',
  '/api/cron',
  // Link previews, fetched by apps such as WhatsApp and iMessage.
  '/api/og/wedding',
]

// Guest-facing tRPC procedures that must be reachable without a session. The
// wedding-website RSVP flow and the /join/[token] self-registration page call
// these from the browser; gating them would redirect the request to the sign-in
// HTML page, which the tRPC client can't parse as JSON. Everything else under
// /api/trpc stays behind the session gate, and each procedure still enforces its
// own authorization (and public rate limit) server-side.
const PUBLIC_TRPC_PROCEDURES = new Set([
  'household.findBySearchPublic',
  'website.submitPublicRsvpForm',
  'selfFill.getByToken',
  'selfFill.registerGuest',
])

const TRPC_PREFIX = '/api/trpc/'

// The tRPC client batches calls, so the path may carry several comma-separated
// procedure names (e.g. /api/trpc/a,b). Allow the request through only when
// every batched procedure is public.
const isPublicTrpcPath = (pathname: string): boolean => {
  if (!pathname.startsWith(TRPC_PREFIX)) return false
  const procedures = pathname.slice(TRPC_PREFIX.length).split(',').filter(Boolean)
  return (
    procedures.length > 0 && procedures.every((procedure) => PUBLIC_TRPC_PROCEDURES.has(procedure))
  )
}
const PUBLIC_EXACT_PATHS = ['/', '/api/blob/upload', '/api/locale', '/pricing', '/open-source']

const isReservedSlug = (slug: string): boolean =>
  reservedWebsiteRootSegmentsSet.has(slug) || slug.startsWith('auth') || slug.startsWith('join')

// `icon` is the browser tab icon, not a page, but follows the same path shape.
const PUBLIC_WEBSITE_PAGES = new Set(['rsvp', 'save-the-date', 'invitation', 'icon'])

const isPublicWebsitePath = (pathname: string): boolean => {
  const segments = pathname.split('/').filter(Boolean)

  // /w/[slug] (wedding website viewer), /w/[slug]/rsvp, and the household
  // save-the-date flow: /w/[slug]/save-the-date, /w/[slug]/save-the-date/[code],
  // /w/[slug]/save-the-date/update
  if (segments[0] === 'w') {
    if (segments.length < 2) return false
    const slug = segments[1]
    if (!slug || isReservedSlug(slug)) return false
    if (segments.length === 2) return true
    // Each content route still enforces website password/invite access itself.
    if (segments.length === 3 && segments[2] && isVoyagePage(segments[2])) return true
    if (segments.length === 3 && segments[2] && PUBLIC_WEBSITE_PAGES.has(segments[2])) return true
    if (segments.length === 4 && segments[2] === 'save-the-date') return true
    return false
  }

  return false
}

const hasPrefix = (pathname: string, prefixes: string[]): boolean =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

const isPublicPath = (pathname: string): boolean =>
  PUBLIC_EXACT_PATHS.includes(pathname) ||
  hasPrefix(pathname, PUBLIC_PREFIXES) ||
  isPublicTrpcPath(pathname) ||
  isPublicWebsitePath(pathname)

const getLegacyWebsiteRedirect = (req: NextRequest): URL | null => {
  const segments = req.nextUrl.pathname.split('/').filter(Boolean)
  if (segments.length !== 1) return null
  const [slug] = segments
  if (!slug || isReservedSlug(slug)) return null
  return new URL(`/w/${slug}${req.nextUrl.search}`, req.url)
}

const buildLocaleResponse = (req: NextRequest, locale: Locale): NextResponse => {
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('X-Locale', locale)

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })
  response.cookies.set('locale', locale, { path: '/', maxAge: 60 * 60 * 24 * 365 })
  return response
}

export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname
  if (isPostHogProxyPath(pathname) || hasPrefix(pathname, ASSISTANT_PREFIXES)) {
    return NextResponse.next()
  }
  const langOverride = req.cookies.get('lang-override')?.value
  const locale: Locale =
    langOverride === 'en' || langOverride === 'es'
      ? langOverride
      : getLocaleFromCountry(req.headers.get('x-vercel-ip-country'))

  if (isPublicPath(pathname)) {
    return buildLocaleResponse(req, locale)
  }

  const legacyWebsiteRedirect = getLegacyWebsiteRedirect(req)
  if (legacyWebsiteRedirect) {
    return NextResponse.redirect(legacyWebsiteRedirect, 302)
  }

  // Check for session token using Better Auth's utility (handles cookie prefixes)
  const sessionToken = getSessionCookie(req)

  // Redirect to sign in for unauthenticated access to protected routes
  if (!sessionToken) {
    const redirectUrl = new URL('/auth/sign-in', req.url)
    redirectUrl.searchParams.set('callbackUrl', `${pathname}${req.nextUrl.search}`)
    return NextResponse.redirect(redirectUrl)
  }

  return buildLocaleResponse(req, locale)
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
  ],
}
