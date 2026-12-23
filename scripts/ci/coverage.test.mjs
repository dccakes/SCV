import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
// biome-ignore lint/style/noRestrictedImports: Node runs this test without TypeScript aliases.
import { annotation, browserException, changedCoverage } from './coverage.mjs'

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
  assert.deepEqual(result, {
    total: 6,
    covered: 4,
    pass: false,
    gaps: [
      { file, line: 5 },
      { file, line: 6 },
    ],
  })
})

test('handles single-line additions, deletions and multiple hunks', () => {
  const result = changedCoverage([file], report, () => '@@ -2 +2 @@\n@@ -4 +4,0 @@\n@@ -6 +6 @@')
  assert.equal(result.total, 2)
  assert.equal(result.covered, 1)
  assert.equal(result.pass, false)
})

test('rejects missing files and ignores declarations, mocks and docs', () => {
  assert.throws(
    () =>
      changedCoverage(
        [file],
        {},
        () => '',
        () => 'export const n = 1'
      ),
    /Missing coverage/
  )
  assert.equal(
    changedCoverage(['src/a.d.ts', 'src/__mocks__/a.ts', 'README.md'], {}, () => '').pass,
    true
  )
})

test('permits absent type-only and comment-only modules but rejects runtime enums and JSX', () => {
  for (const source of ['export type Count = number', '/* docs */', 'export interface Row {}']) {
    const result = changedCoverage(
      [file],
      {},
      () => '@@ -0,0 +1 @@',
      () => source
    )
    assert.equal(result.total, 0)
  }
  for (const source of ['export enum Color { Red }', 'export const view = <div />']) {
    assert.throws(
      () =>
        changedCoverage(
          ['src/view.tsx'],
          {},
          () => '',
          () => source
        ),
      /Missing coverage/
    )
  }
})

test('comments cannot hide an untested return in a JSX block', () => {
  const view = 'src/components/Card.tsx'
  const data = {
    [resolve(view)]: {
      statementMap: { 0: { start: { line: 5 } }, 1: { start: { line: 6 } } },
      s: { 0: 1, 1: 0 },
    },
  }
  assert.equal(changedCoverage([view], data, () => '@@ -0,0 +1,4 @@').total, 0)
  const result = changedCoverage([view], data, () => '@@ -0,0 +1,10 @@')
  assert.equal(result.total, 2)
  assert.equal(result.pass, false)
  assert.deepEqual(result.gaps, [{ file: view, line: 6 }])
})

test('browser exceptions need a label and new evidence for every uncovered component', () => {
  const gaps = [{ file: 'src/components/Card.tsx', line: 2 }]
  const label = [{ name: 'coverage:e2e' }]
  const diff = () => '+  // Browser coverage for src/components/Card.tsx — focus moves after submit'
  assert.equal(browserException(gaps, label, diff), true)
  assert.equal(browserException(gaps, [], diff), false)
  assert.equal(
    browserException(gaps, label, () => diff().slice(1)),
    false
  )
  assert.equal(
    browserException(gaps, label, () => diff().split(' — ')[0]),
    false
  )
  assert.equal(
    browserException([...gaps, { file: 'src/components/Other.tsx' }], label, diff),
    false
  )
  assert.equal(
    browserException([{ file }], label, () => `+// Browser coverage for ${file} — denied`),
    false
  )
})

test('escapes paths in inline coverage annotations', () => {
  const gap = { file: 'src/a,b:%\n.ts', line: 5 }
  assert.match(annotation(gap, false), /^::error file=src\/a%2Cb%3A%25%0A.ts,line=5::/)
  assert.match(annotation(gap, true), /^::warning /)
})
