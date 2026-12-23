/** @jest-environment node */
import { resolveAppOrigin } from '~/lib/app-origin'
import { computePublicWebsiteUrl } from '~/lib/website/public-url'

afterEach(() => jest.restoreAllMocks())

test('local servers generate links for their own port', () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    PORT: '3001',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  })
  expect(computePublicWebsiteUrl('swamp')).toBe('http://localhost:3001/w/swamp')
  expect(resolveAppOrigin('https://example.org')).toBe('https://example.org')
  expect(resolveAppOrigin(undefined)).toBeUndefined()
})

test('the default local origin works without a port override', () => {
  jest.replaceProperty(process, 'env', { ...process.env, PORT: undefined })
  expect(resolveAppOrigin('http://localhost:3000')).toBe('http://localhost:3000')
})
