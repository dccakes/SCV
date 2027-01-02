import { NextResponse } from 'next/server'

import { auth } from '~/lib/auth'
import { MAX_FILE_SIZE } from '~/lib/upload-config'
import { canEditActiveWorkspace } from '~/server/authz/editor-access'
import { fetchImageSafely } from '~/server/infrastructure/http/safe-fetch'
import { putServerBlob } from '~/server/infrastructure/storage/blob-server'

const FETCH_ERRORS = {
  blocked: { error: 'Invalid URL', status: 400 },
  unavailable: { error: 'Failed to fetch image', status: 422 },
  not_image: { error: 'URL does not point to an image', status: 422 },
  too_large: { error: 'Image exceeds size limit', status: 422 },
} as const

export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!(await canEditActiveWorkspace(session))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let body: { url?: string; vendorId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const { url, vendorId } = body
  if (!url || typeof url !== 'string') {
    return NextResponse.json({ error: 'url is required' }, { status: 400 })
  }
  if (!vendorId || typeof vendorId !== 'string') {
    return NextResponse.json({ error: 'vendorId is required' }, { status: 400 })
  }

  const image = await fetchImageSafely(url, { maxBytes: MAX_FILE_SIZE })
  if (!image.ok) {
    const { error, status } = FETCH_ERRORS[image.reason]
    return NextResponse.json({ error }, { status })
  }

  try {
    const rawName = new URL(url).pathname.split('/').pop() ?? 'image'
    const name = rawName.includes('.') ? rawName : `${rawName}.jpg`

    const result = await putServerBlob({
      pathname: `vendor-images/${vendorId}/${name}`,
      body: image.body,
      contentType: image.contentType,
    })

    return NextResponse.json({
      url: result.url,
      key: result.pathname,
      size: image.body.byteLength,
      name,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to process image' }, { status: 500 })
  }
}
