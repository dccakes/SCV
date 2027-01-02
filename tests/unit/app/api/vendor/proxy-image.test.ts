/** @jest-environment node */
import * as dns from 'node:dns/promises'

const mockGetSession = jest.fn()
const mockPutServerBlob = jest.fn()
const mockCanEdit = jest.fn()

jest.mock('~/lib/auth', () => ({
  auth: { api: { getSession: (...args: unknown[]) => mockGetSession(...args) } },
}))
jest.mock('~/server/authz/editor-access', () => ({
  canEditActiveWorkspace: (...args: unknown[]) => mockCanEdit(...args),
}))
jest.mock('~/server/infrastructure/storage/blob-server', () => ({
  putServerBlob: (...args: unknown[]) => mockPutServerBlob(...args),
}))
jest.mock('node:dns/promises', () => ({ lookup: jest.fn() }))

import { POST } from '~/app/api/vendor/proxy-image/route'

const mockFetch = jest.spyOn(global, 'fetch')
const mockLookup = dns.lookup as unknown as jest.Mock

const post = (url: string) =>
  POST(
    new Request('https://app.example.com/api/vendor/proxy-image', {
      method: 'POST',
      body: JSON.stringify({ url, vendorId: 'vendor-1' }),
    })
  )

describe('POST /api/vendor/proxy-image', () => {
  beforeEach(() => {
    mockGetSession.mockReset().mockResolvedValue({ user: { id: 'user-1' } })
    mockCanEdit.mockReset().mockResolvedValue(true)
    mockPutServerBlob.mockReset().mockImplementation(async ({ pathname }) => ({
      url: `https://store.public.blob.vercel-storage.com/${pathname}`,
      pathname,
    }))
    mockLookup.mockReset().mockResolvedValue([{ address: '93.184.216.34', family: 4 }])
    mockFetch
      .mockReset()
      .mockImplementation(
        async () =>
          new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/jpeg' } })
      )
  })

  it('should save an image from a public website', async () => {
    const response = await post('https://example.com/venue.jpg')

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      key: 'vendor-images/vendor-1/venue.jpg',
      size: 2,
      name: 'venue.jpg',
    })
  })

  it('should refuse signed-out requests', async () => {
    mockGetSession.mockResolvedValue(null)

    expect((await post('https://example.com/venue.jpg')).status).toBe(401)
  })

  it('should refuse viewers without requesting the image', async () => {
    mockCanEdit.mockResolvedValue(false)

    expect((await post('https://example.com/venue.jpg')).status).toBe(403)
    expect(mockFetch).not.toHaveBeenCalled()
    expect(mockPutServerBlob).not.toHaveBeenCalled()
  })

  it('should refuse internal addresses without requesting them', async () => {
    const response = await post('http://169.254.169.254/latest/meta-data')

    expect(response.status).toBe(400)
    expect(mockFetch).not.toHaveBeenCalled()
    expect(mockPutServerBlob).not.toHaveBeenCalled()
  })
})
