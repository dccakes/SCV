import assert from 'node:assert/strict'
import test from 'node:test'
// biome-ignore lint/style/noRestrictedImports: Node runs this test without TypeScript aliases.
import { advisories } from './dependencies.mjs'

test('only high and critical advisories count, without duplicate transitive entries', () => {
  const report = {
    auditReportVersion: 2,
    vulnerabilities: {
      one: { via: ['two', { severity: 'moderate', source: 1 }] },
      two: {
        via: [
          { severity: 'critical', source: 2 },
          { severity: 'high', url: 'advisory' },
        ],
      },
    },
  }
  assert.deepEqual([...advisories(report)], ['two 2', 'two advisory'])
})
test('unavailable audit data fails closed', () => {
  assert.throws(() => advisories({ error: 'registry unavailable' }))
})
