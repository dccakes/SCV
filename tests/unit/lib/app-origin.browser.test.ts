/**
 * @jest-environment jsdom
 * @jest-environment-options {"url":"http://localhost:3001/dashboard"}
 */
import { resolveAppOrigin } from '~/lib/app-origin'

test('a local browser uses its own origin and respects configured remote URLs', () => {
  expect(resolveAppOrigin('http://localhost:3000')).toBe('http://localhost:3001')
  expect(resolveAppOrigin('https://example.org')).toBe('https://example.org')
})
