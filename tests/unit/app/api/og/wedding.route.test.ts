/** @jest-environment node */
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

const mockLoad = jest.fn()
jest.mock('~/app/w/[websiteSubUrl]/_lib/load-wedding-by-suburl', () => ({
  loadWeddingBySubUrl: (...args: unknown[]) => mockLoad(...args),
}))
jest.mock('~/lib/observability/logger', () => ({ logger: { warn: jest.fn() } }))
// The real image is checked in the browser tests; here we check what goes into it.
jest.mock('next/og', () => ({
  ImageResponse: jest.fn((element: ReactElement) => new Response(renderToStaticMarkup(element))),
}))

import { GET } from '~/app/api/og/wedding/[websiteSubUrl]/route'

const PHOTO = 'https://store.public.blob.vercel-storage.com/a.webp'
const mockFetch = jest.fn()

const load = (website: object) =>
  mockLoad.mockResolvedValue({
    status: 'ready',
    weddingData: { brideFirstName: 'Fiona', groomFirstName: 'Shrek', website },
  })

const render = async () => {
  const response = await GET({} as never, { params: Promise.resolve({ websiteSubUrl: 's' }) })
  return { status: response.status, html: await response.text() }
}

describe('link preview image', () => {
  const realFetch = global.fetch
  beforeAll(() => {
    global.fetch = mockFetch
  })
  afterAll(() => {
    global.fetch = realFetch
  })

  it('shows the names when there is no headline', async () => {
    load({})
    expect((await render()).html).toContain('Fiona &amp; Shrek')
  })

  it('shows the headline above the names', async () => {
    load({ headline: 'Our Adventure\nBegins', headlineAccent: 'Here.' })
    expect((await render()).html).toMatch(/Our Adventure\sBegins Here\..*Fiona &amp; Shrek/s)
  })

  it('draws an uploaded photo, including formats ImageResponse cannot read', async () => {
    const webp = await sharp({ create: { width: 50, height: 90, channels: 3, background: 'red' } })
      .webp()
      .toBuffer()
    mockFetch.mockResolvedValue(new Response(new Uint8Array(webp)))
    load({ headerImageUrl: PHOTO })

    const [, data] = /data:image\/jpeg;base64,([^"]+)/.exec((await render()).html) ?? []
    expect(await sharp(Buffer.from(data ?? '', 'base64')).metadata()).toMatchObject({
      width: 1200,
      height: 630,
    })
  })

  it('uses the cover photo when there is no header photo', async () => {
    mockFetch.mockRejectedValue(new Error('offline'))
    load({ headerImageUrl: null, coverPhotoUrl: PHOTO })
    expect((await render()).html).toContain('Fiona')
    expect(mockFetch).toHaveBeenCalledWith(PHOTO, expect.anything())
  })

  it.each([
    'http://169.254.169.254/latest/meta-data',
    'https://localhost/a.png',
    'https://evil.example/a.png',
    'https://amazonaws.com.evil.example/a.png',
    'http://store.public.blob.vercel-storage.com/a.png',
    'not a url',
  ])('never fetches %s', async (headerImageUrl) => {
    load({ headerImageUrl })
    expect((await render()).html).toContain('Fiona')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('reveals nothing about a password protected website', async () => {
    mockLoad.mockResolvedValue({ status: 'password-required' })
    const { status, html } = await render()
    expect(status).toBe(200)
    expect(html).toContain('Wedding Website')
    expect(html).not.toContain('<img')
  })

  it('answers 404 for a website that does not exist', async () => {
    mockLoad.mockResolvedValue({ status: 'not-found' })
    expect((await render()).status).toBe(404)
  })
})
