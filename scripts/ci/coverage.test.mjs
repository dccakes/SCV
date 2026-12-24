import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
// biome-ignore lint/style/noRestrictedImports: Node runs this test without TypeScript aliases.
import { changedCoverage } from './coverage.mjs'

const file = 'src/app/[slug]/route.ts'
const report = {
  [resolve(file)]: {
    statementMap: Object.fromEntries([1, 2, 3, 4, 5, 6].map((line) => [line, { start: { line } }])),
    s: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 0, 6: 0 },
  },
}

test('requires 80% of changed instrumented lines, including new files', () => {
  assert.equal(changedCoverage([file], report, () => '@@ -0,0 +1,5 @@').pass, true)
  const result = changedCoverage([file], report, () => '@@ -0,0 +1,7 @@')
  assert.deepEqual(result, { total: 6, covered: 4, pass: false, gaps: [`${file} lines 5, 6`] })
})

test('handles single-line additions, deletions and multiple hunks', () => {
  const result = changedCoverage([file], report, () => '@@ -2 +2 @@\n@@ -4 +4,0 @@\n@@ -6 +6 @@')
  assert.equal(result.total, 2)
  assert.equal(result.covered, 1)
  assert.equal(result.pass, false)
})

test('rejects missing files and ignores declarations, mocks and docs', () => {
  assert.throws(() => changedCoverage([file], {}, () => ''), /Missing coverage/)
  assert.equal(
    changedCoverage(['src/a.d.ts', 'src/__mocks__/a.ts', 'README.md'], {}, () => '').pass,
    true
  )
})
