/** @jest-environment node */
import * as dns from 'node:dns/promises'
import { fetchImageSafely, isSafeFetchUrl } from '~/server/infrastructure/http/safe-fetch'

jest.mock('undici', () => ({
  Agent: jest.fn().mockImplementation(() => ({
    close: jest.fn().mockResolvedValue(undefined),
    destroy: jest.fn().mockResolvedValue(undefined),
  })),
}))
jest.mock('node:dns/promises', () => ({ lookup: jest.fn() }))

const mockFetch = jest.spyOn(global, 'fetch')
const mockLookup = dns.lookup as unknown as jest.Mock

const imageResponse = (body: Uint8Array<ArrayBuffer>, type = 'image/jpeg') =>
  new Response(body, { headers: { 'content-type': type } })

describe('fetchImageSafely', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    mockLookup.mockReset()
    mockLookup.mockResolvedValue([{ address: '93.184.216.34', family: 4 }])
  })

  it('should return the image bytes and type from a public address', async () => {
    mockFetch.mockResolvedValue(imageResponse(new Uint8Array([1, 2, 3]), 'image/PNG; charset=x'))

    const result = await fetchImageSafely('https://example.com/a.png', { maxBytes: 10 })

    expect(result).toEqual({
      ok: true,
      body: Buffer.from([1, 2, 3]),
      contentType: 'image/png',
      finalUrl: 'https://example.com/a.png',
    })
  })

  it.each([
    'http://localhost/a.png',
    'http://127.0.0.1/a.png',
    'http://169.254.169.254/latest/meta-data',
    'http://100.100.100.200/a.png',
    'http://[::1]/a.png',
    'http://[::ffff:10.0.0.1]/a.png',
    'file:///etc/passwd',
    'not a url',
  ])('should not request the unsafe address %s', async (url) => {
    const result = await fetchImageSafely(url, { maxBytes: 10 })

    expect(result).toEqual({ ok: false, reason: 'blocked' })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('should not request a public hostname that resolves to a private address', async () => {
    mockLookup.mockResolvedValue([{ address: '10.0.0.5', family: 4 }])

    const result = await fetchImageSafely('https://rebind.example.com/a.png', { maxBytes: 10 })

    expect(result).toEqual({ ok: false, reason: 'blocked' })
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('should not follow a redirect to a private address', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/admin' } })
    )

    const result = await fetchImageSafely('https://example.com/a.png', { maxBytes: 10 })

    expect(result).toEqual({ ok: false, reason: 'blocked' })
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('should follow a redirect to another public address', async () => {
    mockFetch
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: '/b.jpg' } }))
      .mockResolvedValueOnce(imageResponse(new Uint8Array([9])))

    const result = await fetchImageSafely('https://example.com/a.jpg', { maxBytes: 10 })

    expect(result).toMatchObject({ ok: true, finalUrl: 'https://example.com/b.jpg' })
  })

  it('should stop reading an image that exceeds the limit without a declared length', async () => {
    mockFetch.mockResolvedValue(imageResponse(new Uint8Array(11)))

    expect(await fetchImageSafely('https://example.com/a.jpg', { maxBytes: 10 })).toEqual({
      ok: false,
      reason: 'too_large',
    })
  })

  it.each(['text/html', 'image/svg+xml'])('should reject content of type %s', async (type) => {
    mockFetch.mockResolvedValue(imageResponse(new Uint8Array([1]), type))

    expect(await fetchImageSafely('https://example.com/a', { maxBytes: 10 })).toEqual({
      ok: false,
      reason: 'not_image',
    })
  })

  it('should report a remote error', async () => {
    mockFetch.mockResolvedValue(new Response('no', { status: 403 }))

    expect(await fetchImageSafely('https://example.com/a.jpg', { maxBytes: 10 })).toEqual({
      ok: false,
      reason: 'unavailable',
    })
  })
})

describe('isSafeFetchUrl', () => {
  it.each([
    'https://fcbarcelona.com',
    'https://fdny.example.org',
    'https://febweddings.com',
  ])('should allow the public hostname %s', (url) => {
    expect(isSafeFetchUrl(new URL(url))).toBe(true)
  })
})
