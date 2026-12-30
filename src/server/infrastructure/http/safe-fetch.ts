/**
 * Fetching addresses supplied by users.
 *
 * Every request, including each redirect hop, is limited to public http(s) addresses. The
 * hostname is resolved once and the connection is pinned to that result, so a second DNS lookup
 * cannot swap in an internal address after the check.
 */

import * as dns from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { Agent } from 'undici'

type ResolvedAddress = { address: string; family: number }
type FetchOptions = RequestInit & { dispatcher?: Agent }

const USER_AGENT = 'Mozilla/5.0 (compatible; OSWP/1.0)'
const DEFAULT_TIMEOUT_MS = 10_000
const IMAGE_TIMEOUT_MS = 15_000
const MAX_REDIRECTS = 5

/** SVG is left out on purpose: it can carry scripts. */
const SAFE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']

const NON_PUBLIC_IPV4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
]

const NON_PUBLIC_IPV6: ReadonlyArray<readonly [string, number]> = [
  ['::', 96],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
]

// BlockList also matches IPv4-mapped IPv6 addresses against the IPv4 rules.
const nonPublicAddresses = new BlockList()
for (const [network, prefix] of NON_PUBLIC_IPV4) {
  nonPublicAddresses.addSubnet(network, prefix, 'ipv4')
}
for (const [network, prefix] of NON_PUBLIC_IPV6) {
  nonPublicAddresses.addSubnet(network, prefix, 'ipv6')
}

export class UnsafeUrlError extends Error {
  constructor() {
    super('URL does not point to a public address')
    this.name = 'UnsafeUrlError'
  }
}

export type SafeImageResult =
  | { ok: true; body: Buffer; contentType: string; finalUrl: string }
  | { ok: false; reason: 'blocked' | 'unavailable' | 'not_image' | 'too_large' }

export function isSafeFetchUrl(url: URL): boolean {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return false
  return isIP(hostname) === 0 || isPublicAddress(hostname)
}

/**
 * Requests a URL and passes the final response to `read`. The connection closes when `read`
 * settles, so the body must be consumed inside it. Throws UnsafeUrlError for non-public targets.
 */
export async function withSafeResponse<T>(
  rawUrl: string,
  read: (response: Response, finalUrl: string) => Promise<T>,
  options: { timeoutMs?: number } = {}
): Promise<T> {
  let currentUrl = parseSafeUrl(rawUrl)

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const dispatcher = createPinnedDispatcher(await resolvePublicAddresses(currentUrl))
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

    try {
      const fetchOptions: FetchOptions = {
        headers: { 'User-Agent': USER_AGENT },
        redirect: 'manual',
        signal: controller.signal,
        dispatcher,
      }
      const response = await fetch(currentUrl.href, fetchOptions)
      if (!isRedirectResponse(response)) return await read(response, currentUrl.href)

      const location = response.headers.get('location')
      if (!location) throw new Error('Redirect without a location')
      currentUrl = parseSafeUrl(location, currentUrl.href)
    } finally {
      clearTimeout(timeoutId)
      // destroy, not close: an unread body would keep close() waiting.
      await dispatcher.destroy().catch(() => undefined)
    }
  }

  throw new Error('Too many redirects')
}

/** Downloads an image from a user-supplied address, reading at most `maxBytes`. */
export async function fetchImageSafely(
  url: string,
  options: { maxBytes: number }
): Promise<SafeImageResult> {
  try {
    return await withSafeResponse<SafeImageResult>(
      url,
      async (response, finalUrl) => {
        if (!response.ok) return { ok: false, reason: 'unavailable' }

        const contentType = (response.headers.get('content-type') ?? '')
          .split(';')[0]
          ?.trim()
          .toLowerCase()
        if (!contentType || !SAFE_IMAGE_TYPES.includes(contentType)) {
          return { ok: false, reason: 'not_image' }
        }

        const body = await readBoundedBytes(response, options.maxBytes)
        return body ? { ok: true, body, contentType, finalUrl } : { ok: false, reason: 'too_large' }
      },
      { timeoutMs: IMAGE_TIMEOUT_MS }
    )
  } catch (error) {
    return { ok: false, reason: error instanceof UnsafeUrlError ? 'blocked' : 'unavailable' }
  }
}

async function readBoundedBytes(response: Response, maxBytes: number): Promise<Buffer | null> {
  if (Number(response.headers.get('content-length')) > maxBytes) return null
  if (!response.body) return Buffer.alloc(0)

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let bytesRead = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(chunks)

    bytesRead += value.byteLength
    if (bytesRead > maxBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
}

function parseSafeUrl(rawUrl: string, baseUrl?: string): URL {
  const url = URL.canParse(rawUrl, baseUrl) ? new URL(rawUrl, baseUrl) : null
  if (!url || !isSafeFetchUrl(url)) throw new UnsafeUrlError()
  return url
}

async function resolvePublicAddresses(url: URL): Promise<ResolvedAddress[]> {
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true })
  if (addresses.length === 0) throw new Error('Hostname did not resolve')
  if (!addresses.every(({ address }) => isPublicAddress(address))) throw new UnsafeUrlError()
  return addresses
}

function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 0) return false
  return !nonPublicAddresses.check(address, family === 6 ? 'ipv6' : 'ipv4')
}

function createPinnedDispatcher(addresses: ResolvedAddress[]): Agent {
  const [firstAddress] = addresses
  if (!firstAddress) throw new Error('No resolved address available')

  return new Agent({
    connect: {
      lookup(_hostname, options, callback) {
        if (options.all) {
          callback(null, addresses)
          return
        }
        callback(null, firstAddress.address, firstAddress.family)
      },
    },
  })
}

function isRedirectResponse(response: Response): boolean {
  return [301, 302, 303, 307, 308].includes(response.status)
}
