import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'
import sharp from 'sharp'

import { loadWeddingBySubUrl } from '~/app/w/[websiteSubUrl]/_lib/load-wedding-by-suburl'
import { logger } from '~/lib/observability/logger'
import { coupleIdentity } from '~/templates/voyage/site'

const SIZE = { width: 1200, height: 630 }

/**
 * Where uploaded photos live (see `images.remotePatterns` in next.config.js). This route is
 * public and fetches from the server, so it must not follow whatever address is saved.
 */
const PHOTO_HOST = /\.(public\.blob\.vercel-storage\.com|amazonaws\.com)$/

/** Resized to a JPEG because ImageResponse cannot draw every format a couple may upload. */
async function loadPhoto(url: string | null): Promise<string | null> {
  if (!url || !URL.canParse(url)) return null
  const { protocol, hostname } = new URL(url)
  if (protocol !== 'https:' || !PHOTO_HOST.test(hostname)) return null

  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000) })
    if (!response.ok) return null
    const photo = await sharp(await response.arrayBuffer())
      .rotate()
      .resize(SIZE.width, SIZE.height, { fit: 'cover' })
      .jpeg({ quality: 80 })
      .toBuffer()
    return `data:image/jpeg;base64,${photo.toString('base64')}`
  } catch (error) {
    logger.warn('Link preview photo could not be loaded', { component: 'og-image' }, error)
    return null
  }
}

/** The picture shown when someone shares a wedding website link. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ websiteSubUrl: string }> }
) {
  const { websiteSubUrl } = await params
  const loadResult = await loadWeddingBySubUrl(websiteSubUrl)
  if (loadResult.status === 'not-found') return new Response(null, { status: 404 })

  // Password protected sites get a plain card, so the preview gives nothing away.
  let title = 'Wedding Website'
  let subtitle = ''
  let photo: string | null = null

  if (loadResult.status === 'ready') {
    const { website } = loadResult.weddingData
    const { coupleNames: names } = coupleIdentity(loadResult.weddingData)
    const headline = [website.headline, website.headlineAccent]
      .map((line) => line?.trim())
      .filter(Boolean)
      .join(' ')
    title = headline || names || title
    subtitle = headline ? names : ''
    photo = await loadPhoto(website.headerImageUrl ?? website.coverPhotoUrl)
  }

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#2d5b4e',
        color: '#f7f3ec',
      }}
    >
      {photo ? (
        // biome-ignore lint/performance/noImgElement: ImageResponse draws plain img elements only
        <img src={photo} alt='' {...SIZE} style={{ position: 'absolute', top: 0, left: 0 }} />
      ) : null}
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 80,
          textAlign: 'center',
          background: photo ? 'rgba(0, 0, 0, 0.45)' : 'transparent',
        }}
      >
        <div style={{ fontSize: title.length > 40 ? 56 : 84, lineHeight: 1.15 }}>{title}</div>
        {subtitle ? <div style={{ marginTop: 32, fontSize: 40 }}>{subtitle}</div> : null}
      </div>
    </div>,
    {
      ...SIZE,
      // An hour, so a site that becomes password protected does not stay visible for long.
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
    }
  )
}
