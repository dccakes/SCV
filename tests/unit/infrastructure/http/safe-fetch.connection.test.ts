/** @jest-environment node */
import * as dns from 'node:dns/promises'
import { createServer, type Server } from 'node:http'
import net, { type AddressInfo } from 'node:net'
import { fetchImageSafely } from '~/server/infrastructure/http/safe-fetch'

jest.mock('node:dns/promises', () => ({ lookup: jest.fn() }))

const PUBLIC_ADDRESS = '93.184.216.34'
const mockLookup = dns.lookup as unknown as jest.Mock
const answer = (address: string) => [{ address, family: 4 }]

type PinnedLookup = (
  host: string,
  options: { all: boolean },
  callback: (error: Error | null, addresses: Array<{ address: string }>) => void
) => void

/** Runs the real HTTP client. Sockets go to a local server, and the address chosen is recorded. */
describe('fetchImageSafely connections', () => {
  const dialed: string[] = []
  let server: Server

  beforeAll(async () => {
    server = createServer((request, response) => {
      if (request.url === '/redirect') {
        response.writeHead(302, { location: '/a.png' }).end()
        return
      }
      response.writeHead(200, { 'content-type': 'image/png' }).end('image')
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    const connect = net.connect

    jest.spyOn(net, 'connect').mockImplementation(((options: {
      host: string
      lookup: PinnedLookup
    }) => {
      options.lookup(options.host, { all: true }, (_error, addresses) => {
        dialed.push(...addresses.map(({ address }) => address))
      })
      return connect({ host: '127.0.0.1', port })
    }) as unknown as typeof net.connect)
  })

  beforeEach(() => {
    dialed.length = 0
    mockLookup.mockReset()
  })

  afterAll(async () => {
    jest.restoreAllMocks()
    await new Promise((resolve) => server.close(resolve))
  })

  it('should connect to the checked address even if DNS changes afterwards', async () => {
    mockLookup.mockResolvedValueOnce(answer(PUBLIC_ADDRESS)).mockResolvedValue(answer('127.0.0.1'))

    const result = await fetchImageSafely('http://rebind.example.com/a.png', { maxBytes: 10 })

    expect(result.ok).toBe(true)
    expect(dialed).toEqual([PUBLIC_ADDRESS])
  })

  it('should check DNS again on a redirect to the same host', async () => {
    mockLookup
      .mockResolvedValueOnce(answer(PUBLIC_ADDRESS))
      .mockResolvedValue(answer('169.254.169.254'))

    const result = await fetchImageSafely('http://rebind.example.com/redirect', { maxBytes: 10 })

    expect(result).toEqual({ ok: false, reason: 'blocked' })
    expect(dialed).toEqual([PUBLIC_ADDRESS])
  })
})
