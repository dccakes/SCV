import { isAllowedClientId, isMcpAvailable } from '~/lib/mcp/config'
import {
  describeDestination,
  getReauthorizeUrl,
  isExpired,
  toQuery,
} from '~/lib/mcp/connect-request'

jest.mock('~/lib/app-base-url', () => ({ appBaseUrl: 'http://localhost:3000' }))

describe('connection request', () => {
  it('keeps repeated values, which the signature covers', () => {
    expect(toQuery({ a: ['1', '2'], b: '3', c: undefined }).toString()).toBe('a=1&a=2&b=3')
  })

  it('treats unsigned and old requests as expired', () => {
    const future = String(Math.floor(Date.now() / 1000) + 60)
    expect(isExpired(new URLSearchParams({ exp: future }))).toBe(true)
    expect(isExpired(new URLSearchParams({ sig: 'x' }))).toBe(true)
    expect(isExpired(new URLSearchParams({ sig: 'x', exp: '1' }))).toBe(true)
    expect(isExpired(new URLSearchParams({ sig: 'x', exp: future }))).toBe(false)
  })

  it('names where the person will be sent', () => {
    expect(describeDestination('https://claude.ai/api/mcp/auth_callback')).toBe('claude.ai')
    expect(describeDestination('http://127.0.0.1:5000/callback')).toBe('an app on this computer')
    expect(describeDestination('http://localhost.evil.com/x')).toBe('localhost.evil.com')
    expect(describeDestination('nope')).toBeNull()
  })

  it('restarts a request for a fresh sign-in once, without the signed parts', () => {
    const query = new URLSearchParams(
      'client_id=c&prompt=login consent&max_age=0&sig=s&exp=1&ba_iat=2'
    )
    const url = getReauthorizeUrl(query)
    expect(url).toBe('/api/auth/oauth2/authorize?client_id=c&prompt=consent')
    expect(getReauthorizeUrl(new URLSearchParams(url?.split('?')[1]))).toBeNull()
  })
})

describe('who can connect', () => {
  it('only accepts apps published by an allowed origin', () => {
    expect(isAllowedClientId('https://claude.ai/oauth/mcp-oauth-client-metadata')).toBe(true)
    expect(isAllowedClientId('https://claude.ai.evil.com/x')).toBe(false)
    expect(isAllowedClientId('http://claude.ai/x')).toBe(false)
    expect(isAllowedClientId('claude')).toBe(false)
  })

  it('needs HTTPS except on this machine', () => {
    expect(isMcpAvailable('https://example.com')).toBe(true)
    expect(isMcpAvailable('http://localhost:3000')).toBe(true)
    expect(isMcpAvailable('http://192.168.1.5:3000')).toBe(false)
  })
})
