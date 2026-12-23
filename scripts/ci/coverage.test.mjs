import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { annotation, browserException, changedCoverage as score } from './coverage.mjs'

const changedCoverage = (files, report, diff, read = () => '') => score(files, report, diff, read)

const file = 'src/app/[slug]/route.ts'
const report = {
  [resolve(file)]: {
    branchMap: {},
    statementMap: Object.fromEntries([1, 2, 3, 4, 5, 6].map((line) => [line, { start: { line } }])),
    s: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 0, 6: 0 },
  },
}

test('requires 80% of changed instrumented lines, including new files', () => {
  assert.equal(changedCoverage([file], report, () => '@@ -0,0 +1,5 @@').pass, true)
  const result = changedCoverage([file], report, () => '@@ -0,0 +1,7 @@')
  assert.deepEqual(result, {
    total: 6,
    branches: { covered: 0, total: 0 },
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
  for (const source of [
    'export type Count = number',
    '/* docs */',
    'export interface Row {}',
    "'use client'; export type View = number",
    '"use server"; export interface Row {}',
  ]) {
    const result = changedCoverage(
      [file],
      {},
      () => '@@ -0,0 +1 @@',
      () => source
    )
    assert.equal(result.total, 0)
  }
  for (const source of [
    'export enum Color { Red }',
    'export const view = <div />',
    "'use client'; export const runtime = true",
    "export {} from './init'",
  ]) {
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
      branchMap: {},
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
  const event = {
    action: 'labeled',
    label: { name: 'coverage:e2e' },
    pull_request: { head: { sha: 'abc' } },
  }
  const diff = () => '+  // Browser coverage for src/components/Card.tsx — focus moves after submit'
  assert.equal(browserException(gaps, event, 'abc', diff), true)
  assert.equal(browserException(gaps, {}, 'abc', diff), false)
  assert.equal(browserException(gaps, event, 'new-commit', diff), false)
  for (const action of ['synchronize', 'reopened', 'edited', 'unlabeled']) {
    assert.equal(browserException(gaps, { ...event, action }, 'abc', diff), false)
  }
  assert.equal(browserException(gaps, { ...event, label: { name: 'other' } }, 'abc', diff), false)
  assert.equal(
    browserException(gaps, event, 'abc', () => diff().slice(1)),
    false
  )
  assert.equal(
    browserException(gaps, event, 'abc', () => diff().split(' — ')[0]),
    false
  )
  assert.equal(
    browserException([...gaps, { file: 'src/components/Other.tsx' }], event, 'abc', diff),
    false
  )
  assert.equal(
    browserException([{ file }], event, 'abc', () => `+// Browser coverage for ${file} — denied`),
    false
  )
})

test('escapes paths in inline coverage annotations', () => {
  const gap = { file: 'src/a,b:%\n.ts', line: 5 }
  assert.match(annotation(gap, false), /^::error file=src\/a%2Cb%3A%25%0A.ts,line=5::/)
  assert.match(annotation(gap, true), /^::warning /)
})

const span = (first, last) => ({ start: { line: first }, end: { line: last } })

test('scores a multiline JSX edit once and ignores comments, types and closing punctuation', () => {
  const view = 'src/components/Card.tsx'
  const source = [
    'const Card = () => {',
    '  type Props = { label: string }',
    '  return (',
    '    // Help text',
    '    <Button',
    '       title="Submit"',
    '    />',
    '  )',
    '}',
  ].join('\n')
  const data = {
    [resolve(view)]: {
      branchMap: {},
      statementMap: { 0: span(1, 9), 1: span(3, 8) },
      s: { 0: 1, 1: 0 },
    },
  }
  const scoreHunk = (hunk) =>
    changedCoverage(
      [view],
      data,
      () => hunk,
      () => source
    )
  for (const n of [2, 4, 8]) assert.equal(scoreHunk(`@@ -1 +${n} @@`).total, 0)
  assert.deepEqual(scoreHunk('@@ -1 +6 @@').gaps, [{ file: view, line: 6 }])
  const result = scoreHunk('@@ -1 +5,2 @@')
  assert.equal(result.total, 1)
  assert.equal(result.pass, false)
})

test('an executed statement still fails for an untested changed ternary or short-circuit path', () => {
  for (const [type, expression] of [
    ['cond-expr', 'ok ? yes :'],
    ['binary-expr', 'ok &&'],
  ]) {
    const entry = {
      statementMap: { 0: span(1, 2) },
      s: { 0: 1 },
      branchMap: { 0: { type, loc: span(1, 2), locations: [span(1, 1), span(2, 2)] } },
      b: { 0: [2, 0] },
    }
    const measure = () =>
      changedCoverage(
        [file],
        { [resolve(file)]: entry },
        () => '@@ -2 +2 @@',
        () => `const out = ${expression}\n  fallback()`
      )
    const result = measure()
    assert.equal(result.covered, 1)
    assert.deepEqual(result.branches, { covered: 1, total: 2 })
    assert.equal(result.pass, false)
    assert.deepEqual(result.gaps, [{ file, line: 2, missed: 1 }])
    entry.b[0] = [2, 1]
    assert.equal(measure().pass, true)
    entry.b[0] = [1]
    assert.throws(measure, /Missing branch data/)
  }
})

test('checks a multiline if condition without penalizing unrelated edits inside its body', () => {
  const entry = {
    statementMap: { 0: span(1, 5), 1: span(4, 4) },
    s: { 0: 1, 1: 1 },
    branchMap: { 0: { type: 'if', loc: span(1, 5), locations: [span(1, 5), {}] } },
    b: { 0: [1, 0] },
  }
  const measure = (n) =>
    changedCoverage(
      [file],
      { [resolve(file)]: entry },
      () => `@@ -1 +${n} @@`,
      () => 'if (\n  allowed\n) {\n  run()\n}'
    )
  assert.equal(measure(2).pass, false)
  assert.equal(measure(4).branches.total, 0)
})

test('changing a switch case measures its outcomes and accepts exactly 80 percent', () => {
  const entry = {
    statementMap: { 0: span(1, 7) },
    s: { 0: 1 },
    branchMap: {
      0: { type: 'switch', loc: span(1, 7), locations: [2, 3, 4, 5, 6].map((n) => span(n, n)) },
    },
    b: { 0: [1, 1, 1, 1, 0] },
  }
  const measure = () =>
    changedCoverage(
      [file],
      { [resolve(file)]: entry },
      () => '@@ -2 +2 @@',
      () => 'switch (n) {\ncase 1:\ncase 2:\ncase 3:\ncase 4:\ndefault: break\n}'
    )
  assert.deepEqual(measure().branches, { covered: 4, total: 5 })
  assert.equal(measure().pass, true)
  entry.b[0][1] = 0
  assert.equal(measure().pass, false)
})
