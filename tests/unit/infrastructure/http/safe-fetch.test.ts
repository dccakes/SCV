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

  it.each([
    '8.8.8.8',
    '[2606:4700:4700::1111]',
    '[2a00:1450:4009:81f::200e]',
  ])('should allow the public address %s', (host) => {
    expect(isSafeFetchUrl(new URL(`https://${host}/`))).toBe(true)
  })

  it.each([
    ['decimal loopback', '2130706433'],
    ['hex metadata address', '0xA9FEA9FE'],
    ['octal loopback', '0177.0.0.1'],
    ['documentation range', '192.0.2.1'],
    ['documentation range', '198.51.100.1'],
    ['documentation range', '203.0.113.1'],
    ['retired 6to4 relay', '192.88.99.1'],
    ['IPv4-mapped', '[::ffff:127.0.0.1]'],
    ['IPv4-translated', '[::ffff:0:127.0.0.1]'],
    ['IPv4-compatible', '[::127.0.0.1]'],
    ['NAT64', '[64:ff9b::a9fe:a9fe]'],
    ['6to4', '[2002:7f00:1::]'],
    ['Teredo', '[2001:0:7f00:1::]'],
    ['IPv6 metadata address', '[fd00:ec2::254]'],
    ['link-local', '[fe80::1]'],
    ['site-local', '[fec0::1]'],
    ['discard-only', '[100::1]'],
    ['IPv6 documentation range', '[2001:db8::1]'],
    ['IPv6 documentation range', '[3fff::1]'],
    ['unassigned', '[4000::1]'],
  ])('should refuse a %s address (%s)', (_kind, host) => {
    expect(isSafeFetchUrl(new URL(`http://${host}/`))).toBe(false)
  })
})
