import { isSafeFetchUrl, withSafeResponse } from '~/server/infrastructure/http/safe-fetch'

type CandidatePage = {
  url: string
  linkText: string
  score: number
}

type FetchedPage = {
  url: string
  html: string
  score: number
  isHomepage: boolean
}

type CandidateImage = {
  url: string
  source: ImageSource
  pageScore: number
  pageIndex: number
  width?: number
  height?: number
}

type ImageSource = 'direct-link' | 'img' | 'srcset' | 'lazy' | 'background' | 'social'

const MAX_RESULTS = 20
const MAX_SECONDARY_PAGES = 3
const MAX_SITEMAP_BYTES = 500_000
const MAX_SITEMAP_URLS = 200
// One page the user asked for, so worth reading further than the pages we crawl
const MAX_SINGLE_PAGE_BYTES = 3_000_000

const MEDIA_TERMS = [
  'gallery',
  'galleries',
  'photos',
  'photo',
  'portfolio',
  'weddings',
  'wedding',
  'events',
  'event',
  'venue',
  'venues',
  'spaces',
  'rooms',
  'galeria',
  'fotos',
  'foto',
  'bodas',
  'boda',
  'eventos',
  'evento',
  'salon',
  'salones',
  'banquetes',
  'habitaciones',
]

const SOCIAL_HOSTS = [
  'facebook.com',
  'instagram.com',
  'pinterest.com',
  'tiktok.com',
  'twitter.com',
  'x.com',
  'youtube.com',
]

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']
const SIZE_PARAMS = ['resize', 'w', 'width', 'h', 'height']
const BLOCKED_PAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.gif',
  '.svg',
  '.ico',
  '.pdf',
  '.mp4',
  '.mov',
  '.avi',
  '.webm',
  '.css',
  '.js',
  '.zip',
]

export async function fetchWebsiteImages(url: string): Promise<string[]> {
  const submittedUrl = toUrl(url)
  if (!submittedUrl || !isSafeFetchUrl(submittedUrl)) return []

  const homepageResponse = await fetchText(submittedUrl.href)
  if (!homepageResponse) return []
  const { finalUrl, text: homepage } = homepageResponse
  const finalSubmittedUrl = new URL(finalUrl)
  if (!homepage) return []

  const candidatePages = await discoverCandidatePages(homepage, finalSubmittedUrl)
  const secondaryPages = await fetchSecondaryPages(candidatePages)
  const pages: FetchedPage[] = [
    { url: finalSubmittedUrl.href, html: homepage, score: 0, isHomepage: true },
    ...secondaryPages,
  ]

  return rankCandidateImages(
    pages.flatMap((page, pageIndex) => extractCandidateImages(page, pageIndex))
  )
}

/**
 * Images on one page, without visiting any other page. The share image comes first because on an
 * article or product page it is usually the picture the link was shared for.
 */
export async function fetchPageImages(url: string): Promise<string[]> {
  const pageUrl = toUrl(url)
  if (!pageUrl || !isSafeFetchUrl(pageUrl)) return []
  if (isImageUrl(pageUrl)) return [pageUrl.href]

  const response = await fetchText(pageUrl.href, MAX_SINGLE_PAGE_BYTES)
  if (!response) return []

  const page = { url: response.finalUrl, html: response.text, score: 0, isHomepage: false }
  const images = [
    ...extractShareImages(page),
    ...rankCandidateImages(extractCandidateImages(page, 0)),
  ]
  return keepLargestSizes(images).slice(0, MAX_RESULTS)
}

/** Share images often come from a CDN without a file extension, so any web address counts. */
function extractShareImages(page: FetchedPage): string[] {
  return (page.html.match(/<meta\b[^>]*>/gi) ?? []).flatMap((tag) => {
    const attrs = parseAttributes(tag)
    if ((attrs.get('property') ?? attrs.get('name')) !== 'og:image') return []

    const imageUrl = resolveUrl(attrs.get('content'), page.url)
    return imageUrl && isSafeFetchUrl(imageUrl) ? [imageUrl.href] : []
  })
}

async function fetchText(
  url: string,
  maxBytes = MAX_SITEMAP_BYTES
): Promise<{ finalUrl: string; text: string } | null> {
  try {
    const result = await withSafeResponse(url, async (response, finalUrl) => {
      if (!response.ok) return null

      const contentLength = response.headers?.get('content-length')
      if (contentLength && parseInt(contentLength, 10) > maxBytes) return null

      const text = await readBoundedResponseText(response, maxBytes)
      return text === null ? null : { finalUrl, text }
    })
    return result
  } catch {
    return null
  }
}

async function readBoundedResponseText(
  response: Response,
  maxBytes: number
): Promise<string | null> {
  if (!response.body) {
    const text = await response.text()
    return text.length > maxBytes ? null : text
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const chunks: string[] = []
  let bytesRead = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunkBytes = typeof value === 'string' ? new TextEncoder().encode(value) : value
      bytesRead += chunkBytes.byteLength
      if (bytesRead > maxBytes) {
        await reader.cancel()
        return null
      }

      chunks.push(decoder.decode(chunkBytes, { stream: true }))
    }

    chunks.push(decoder.decode())
    return chunks.join('')
  } finally {
    reader.releaseLock()
  }
}

async function discoverCandidatePages(html: string, submittedUrl: URL): Promise<CandidatePage[]> {
  const pages = new Map<string, CandidatePage>()

  for (const page of extractNavigationPages(html, submittedUrl)) {
    addCandidatePage(pages, page)
  }

  const sitemap = await fetchText(new URL('/sitemap.xml', submittedUrl).href)
  if (sitemap) {
    for (const page of extractSitemapPages(sitemap.text, submittedUrl)) {
      addCandidatePage(pages, page)
    }
  }

  const sortedPages = [...pages.values()]
    .filter((page) => page.url !== submittedUrl.href)
    .sort((a, b) => b.score - a.score || a.url.localeCompare(b.url))

  const likelyMediaPages = sortedPages.filter((page) => page.score >= 10)
  const densityProbePages = sortedPages.filter((page) => page.score < 10)

  return [...likelyMediaPages, ...densityProbePages].slice(0, MAX_SECONDARY_PAGES)
}

async function fetchSecondaryPages(candidatePages: CandidatePage[]): Promise<FetchedPage[]> {
  const results = await Promise.allSettled(
    candidatePages.map(async (page): Promise<FetchedPage | null> => {
      const response = await fetchText(page.url)
      if (!response) return null

      return {
        url: response.finalUrl,
        html: response.text,
        score: scoreCandidatePage(new URL(response.finalUrl), page.linkText, response.text),
        isHomepage: false,
      }
    })
  )

  return results.flatMap((result) =>
    result.status === 'fulfilled' && result.value ? [result.value] : []
  )
}

function addCandidatePage(pages: Map<string, CandidatePage>, candidate: CandidatePage) {
  const current = pages.get(candidate.url)
  if (!current || candidate.score > current.score) {
    pages.set(candidate.url, candidate)
  }
}

function extractNavigationPages(html: string, baseUrl: URL): CandidatePage[] {
  const links = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) ?? []

  return links.flatMap((link) => {
    const attrs = parseAttributes(link)
    const href = attrs.get('href')
    const resolvedUrl = resolveSameOriginPageUrl(href, baseUrl)
    if (!resolvedUrl) return []

    const linkText = stripTags(link).trim()
    const score = scoreCandidatePage(resolvedUrl, linkText, link)
    return [{ url: resolvedUrl.href, linkText, score }]
  })
}

function extractSitemapPages(xml: string, baseUrl: URL): CandidatePage[] {
  const locMatches = [...xml.slice(0, MAX_SITEMAP_BYTES).matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)]
    .slice(0, MAX_SITEMAP_URLS)
    .map((match) => decodeHtmlEntity((match[1] ?? '').trim()))

  return locMatches.flatMap((loc) => {
    const resolvedUrl = resolveSameOriginPageUrl(loc, baseUrl)
    if (!resolvedUrl) return []

    const score = scoreCandidatePage(resolvedUrl, '', '')
    return [{ url: resolvedUrl.href, linkText: '', score }]
  })
}

function scoreCandidatePage(url: URL, linkText: string, html: string): number {
  const haystack = normalizeText(`${url.pathname} ${linkText}`)
  const termScore = MEDIA_TERMS.reduce(
    (score, term) => score + (haystack.includes(term) ? 20 : 0),
    0
  )
  const imageDensity = countImageReferences(html || url.pathname)
  const densityScore = Math.min(imageDensity * 4, 24)
  const depthPenalty = Math.max(url.pathname.split('/').filter(Boolean).length - 2, 0) * 2

  return termScore + densityScore - depthPenalty
}

function extractCandidateImages(page: FetchedPage, pageIndex: number): CandidateImage[] {
  const candidates: CandidateImage[] = []

  for (const tag of page.html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs = parseAttributes(tag)
    const key = attrs.get('property') ?? attrs.get('name')
    if (key !== 'og:image' && key !== 'twitter:image') continue
    addCandidateImage(candidates, attrs.get('content'), page, pageIndex, 'social')
  }

  for (const tag of page.html.match(/<a\b[^>]*>/gi) ?? []) {
    const attrs = parseAttributes(tag)
    addCandidateImage(candidates, attrs.get('href'), page, pageIndex, 'direct-link')
  }

  for (const tag of page.html.match(/<img\b[^>]*>/gi) ?? []) {
    const attrs = parseAttributes(tag)
    const dimensions = getImageDimensions(attrs)
    const hasLargeDimensions =
      dimensions.width === undefined ||
      dimensions.height === undefined ||
      (dimensions.width >= 400 && dimensions.height >= 400)

    if (!page.isHomepage || dimensions.width !== undefined || dimensions.height !== undefined) {
      if (hasLargeDimensions) {
        addCandidateImage(candidates, attrs.get('src'), page, pageIndex, 'img', dimensions)
      }
    }

    for (const attr of ['data-src', 'data-lazy-src', 'data-original']) {
      addCandidateImage(candidates, attrs.get(attr), page, pageIndex, 'lazy', dimensions)
    }

    for (const srcsetUrl of parseSrcset(attrs.get('srcset'))) {
      addCandidateImage(candidates, srcsetUrl, page, pageIndex, 'srcset', dimensions)
    }
  }

  for (const match of page.html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) {
    addCandidateImage(candidates, match[1], page, pageIndex, 'background')
  }

  return candidates
}

function addCandidateImage(
  candidates: CandidateImage[],
  rawUrl: string | undefined,
  page: FetchedPage,
  pageIndex: number,
  source: ImageSource,
  dimensions: { width?: number; height?: number } = {}
) {
  const url = resolveImageUrl(rawUrl, page.url)
  if (!url || isLowValueImageUrl(url, dimensions)) return

  candidates.push({
    url: url.href,
    source,
    pageScore: page.score,
    pageIndex,
    ...dimensions,
  })
}

function rankCandidateImages(candidates: CandidateImage[]): string[] {
  const bestByUrl = new Map<string, CandidateImage>()

  for (const candidate of candidates) {
    const current = bestByUrl.get(candidate.url)
    if (!current || scoreCandidateImage(candidate) > scoreCandidateImage(current)) {
      bestByUrl.set(candidate.url, candidate)
    }
  }

  const rankedUrls = [...bestByUrl.values()]
    .sort(
      (a, b) =>
        scoreCandidateImage(b) - scoreCandidateImage(a) ||
        a.pageIndex - b.pageIndex ||
        a.url.localeCompare(b.url)
    )
    .map((candidate) => candidate.url)
  return keepLargestSizes(rankedUrls).slice(0, MAX_RESULTS)
}

/** Sites list one photo in several sizes. Keeps the largest, in the place of the first one. */
function keepLargestSizes(urls: string[]): string[] {
  const largest = new Map<string, { url: string; width: number }>()

  for (const url of urls) {
    const { photo, width } = parseSizedUrl(url)
    const current = largest.get(photo)
    if (!current || width > current.width) largest.set(photo, { url, width })
  }

  return [...largest.values()].map(({ url }) => url)
}

/** Reads sizes written as photo-300x200.jpg or photo.jpg?w=300. No size means the original. */
function parseSizedUrl(rawUrl: string): { photo: string; width: number } {
  const url = new URL(rawUrl)
  const widths: number[] = []

  url.pathname = url.pathname.replace(/-(\d{2,4})x\d{2,4}(?=\.\w+$)/, (_suffix, width: string) => {
    widths.push(Number(width))
    return ''
  })
  for (const name of SIZE_PARAMS) {
    const width = Number.parseInt(url.searchParams.get(name) ?? '', 10)
    if (Number.isFinite(width)) widths.push(width)
    url.searchParams.delete(name)
  }

  return { photo: url.href, width: widths.length > 0 ? Math.min(...widths) : Infinity }
}

function scoreCandidateImage(candidate: CandidateImage): number {
  const sourceScore: Record<ImageSource, number> = {
    'direct-link': 90,
    lazy: 80,
    srcset: 75,
    background: 70,
    img: 65,
    social: 5,
  }
  const dimensionScore =
    candidate.width && candidate.height
      ? Math.min((candidate.width * candidate.height) / 80_000, 20)
      : 0

  return candidate.pageScore * 5 + sourceScore[candidate.source] + dimensionScore
}

function resolveSameOriginPageUrl(rawUrl: string | undefined, baseUrl: URL): URL | null {
  const resolvedUrl = resolveUrl(rawUrl, baseUrl.href)
  if (!resolvedUrl) return null
  if (!isSafeFetchUrl(resolvedUrl)) return null
  if (resolvedUrl.origin !== baseUrl.origin) return null
  if (isSocialUrl(resolvedUrl) || isBlockedPageUrl(resolvedUrl)) return null
  resolvedUrl.hash = ''
  return resolvedUrl
}

function resolveImageUrl(rawUrl: string | undefined, baseUrl: string): URL | null {
  const resolvedUrl = resolveUrl(rawUrl, baseUrl)
  if (!resolvedUrl) return null
  if (resolvedUrl.protocol !== 'http:' && resolvedUrl.protocol !== 'https:') return null
  if (!isImageUrl(resolvedUrl)) return null
  resolvedUrl.hash = ''
  return resolvedUrl
}

function resolveUrl(rawUrl: string | undefined, baseUrl: string): URL | null {
  if (!rawUrl) return null
  const trimmed = decodeHtmlEntity(rawUrl.trim())
  if (
    !trimmed ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return null
  }

  try {
    return new URL(trimmed, baseUrl)
  } catch {
    return null
  }
}

function toUrl(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl)
  } catch {
    return null
  }
}

function isSocialUrl(url: URL): boolean {
  return SOCIAL_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
}

function isBlockedPageUrl(url: URL): boolean {
  const pathname = url.pathname.toLowerCase()
  return BLOCKED_PAGE_EXTENSIONS.some((extension) => pathname.endsWith(extension))
}

function isImageUrl(url: URL): boolean {
  const pathname = url.pathname.toLowerCase()
  return IMAGE_EXTENSIONS.some((extension) => pathname.endsWith(extension))
}

function isLowValueImageUrl(url: URL, dimensions: { width?: number; height?: number }): boolean {
  const pathname = normalizeText(url.pathname)
  if (pathname.includes('.svg') || pathname.includes('favicon') || pathname.includes('logo'))
    return true
  if (pathname.includes('icon') || pathname.includes('qr') || pathname.includes('pixel'))
    return true
  if (dimensions.width !== undefined && dimensions.height !== undefined) {
    return dimensions.width < 100 || dimensions.height < 100
  }
  return false
}

function parseAttributes(tag: string): Map<string, string> {
  const attrs = new Map<string, string>()
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
    const name = match[1]
    if (!name) continue
    attrs.set(name.toLowerCase(), decodeHtmlEntity(match[2] ?? match[3] ?? match[4] ?? ''))
  }
  return attrs
}

function getImageDimensions(attrs: Map<string, string>): { width?: number; height?: number } {
  const width = parseDimension(attrs.get('width'))
  const height = parseDimension(attrs.get('height'))
  return { width, height }
}

function parseDimension(value: string | undefined): number | undefined {
  if (!value) return undefined
  const parsed = parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : undefined
}

function parseSrcset(srcset: string | undefined): string[] {
  if (!srcset) return []
  return srcset
    .split(',')
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter((url): url is string => Boolean(url))
}

function stripTags(html: string): string {
  return decodeHtmlEntity(html.replace(/<[^>]+>/g, ' '))
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function countImageReferences(value: string): number {
  const normalized = value.toLowerCase()
  return IMAGE_EXTENSIONS.reduce((count, extension) => {
    return count + (normalized.match(new RegExp(escapeRegExp(extension), 'g'))?.length ?? 0)
  }, 0)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function decodeHtmlEntity(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}
