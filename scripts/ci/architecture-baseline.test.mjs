import assert from 'node:assert/strict'
import test from 'node:test'
// biome-ignore lint/style/noRestrictedImports: Node runs this test without TypeScript aliases.
import { compareBaseline } from './architecture-baseline.mjs'

const violation = (name, from, to, severity = 'error') => ({
  type: 'dependency',
  from,
  to,
  rule: { name, severity },
})

const a = violation('db-only-in-repositories', 'src/lib/auth.ts', 'src/server/db.ts')
const b = violation(
  'domain-isolation',
  'src/server/domains/x/x.service.ts',
  'src/server/domains/y/index.ts'
)
const c = violation(
  'lib-is-not-a-feature-layer',
  'src/lib/etta/a.ts',
  'src/server/domains/z/index.ts',
  'warn'
)

test('passes when the baseline matches the current violations and the base branch', () => {
  const result = compareBaseline({ baseline: [a, b], current: [a, b], base: [a, b] })
  assert.deepEqual(result, { pass: true, stale: [], added: [] })
})

test('passes when a violation was fixed and the baseline was regenerated', () => {
  const result = compareBaseline({ baseline: [a], current: [a], base: [a, b] })
  assert.equal(result.pass, true)
})

test('fails with stale entries when a violation was fixed but the baseline was not regenerated', () => {
  const result = compareBaseline({ baseline: [a, b], current: [a], base: [a, b] })
  assert.equal(result.pass, false)
  assert.deepEqual(result.stale, [b])
  assert.deepEqual(result.added, [])
})

test('fails when the baseline gains an entry the base branch did not have', () => {
  const result = compareBaseline({ baseline: [a, b, c], current: [a, b, c], base: [a, b] })
  assert.equal(result.pass, false)
  assert.deepEqual(result.added, [c])
})

test('skips the base-branch comparison when no base baseline is available', () => {
  const result = compareBaseline({ baseline: [a, b], current: [a, b], base: null })
  assert.equal(result.pass, true)
})

test('treats the same files under a different rule as a different violation', () => {
  const other = { ...a, rule: { name: 'use-infrastructure-database-entrypoint', severity: 'warn' } }
  const result = compareBaseline({ baseline: [a, other], current: [a, other], base: [a] })
  assert.deepEqual(result.added, [other])
})
