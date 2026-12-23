import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const minimum = 80

// An omitted module may contain erased types, directives and an empty
// module marker. Any other emitted statement requires a coverage record.
function emitsCode(file, source) {
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      removeComments: true,
      verbatimModuleSyntax: true,
    },
  })
  const js = ts.createSourceFile('output.js', outputText, ts.ScriptTarget.ES2022)
  return js.statements.some((node) => {
    if (ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)) {
      return !['use client', 'use server', 'use strict'].includes(node.expression.text)
    }
    return !(
      ts.isExportDeclaration(node) &&
      !node.moduleSpecifier &&
      node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      !node.exportClause.elements.length
    )
  })
}

function addedLines(patch) {
  const lines = new Set()
  for (const match of patch.matchAll(/^@@ -[\d,]+ \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(match[1])
    const count = Number(match[2] ?? 1)
    for (let line = start; line < start + count; line++) lines.add(line)
  }
  return lines
}

// Avoid credit for whitespace, comments or erased types inside a covered
// multiline statement. Only map executable edits to their enclosing statement.
function expressionLines(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest)
  const lines = new Set()
  const conditionEnds = new Map()
  const lineAt = (pos) => tree.getLineAndCharacterOfPosition(pos).line + 1
  function visit(node) {
    if (ts.isTypeNode(node) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))
      return
    if (ts.isIfStatement(node) || ts.isSwitchStatement(node)) {
      conditionEnds.set(lineAt(node.getStart(tree)), lineAt(node.expression.end))
    }
    if (ts.isBinaryExpression(node)) lines.add(lineAt(node.operatorToken.getStart(tree)))
    if (ts.isExpression(node) || ts.isJsxAttribute(node) || ts.isJsxText(node)) {
      if (!ts.isJsxText(node) || node.text.trim()) lines.add(lineAt(node.getStart(tree)))
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { lines, conditionEnds }
}

function changedStatements(entry, changed, expressions) {
  const hits = new Map()
  const touched = new Map()
  const multiline = []
  for (const [id, { start, end }] of Object.entries(entry.statementMap)) {
    const line = start.line
    hits.set(line, (hits.get(line) ?? false) || entry.s[id] > 0)
    if (end?.line > line) multiline.push({ line, end: end.line })
  }
  // Prefer the innermost statement, and score its start line only once
  // even if multiple continuation lines changed.
  multiline.sort((a, b) => b.line - a.line)
  for (const line of changed) {
    if (hits.has(line)) touched.set(line, line)
    else if (expressions.has(line)) {
      const parent = multiline.find((s) => s.line < line && line <= s.end)
      if (parent && !touched.has(parent.line)) touched.set(parent.line, line)
    }
  }
  return [...touched].map(([start, line]) => ({ line, hit: hits.get(start) }))
}

export function changedCoverage(files, report, diff, read = (file) => readFileSync(file, 'utf8')) {
  let total = 0
  let covered = 0
  const branches = { covered: 0, total: 0 }
  const gaps = []
  for (const file of files) {
    if (!/^src\/.*\.[jt]sx?$/.test(file) || /\.d\.ts$|\/__mocks__\//.test(file)) continue
    const entry = report[resolve(file)]
    const source = read(file)
    if (!entry || !Object.keys(entry.statementMap).length) {
      if (!emitsCode(file, source)) continue
      throw new Error(`Missing coverage for ${file}`)
    }
    const changed = addedLines(diff(file))
    const { lines, conditionEnds } = expressionLines(file, source)
    const edits = [...changed].filter((n) => lines.has(n))
    for (const { line, hit } of changedStatements(entry, changed, lines)) {
      total++
      if (hit) covered++
      else gaps.push({ file, line })
    }

    // A change in an if/switch body alone doesn't change the decision.
    // For ternaries and short-circuit expressions either arm can change.
    for (const [id, { loc, type, locations }] of Object.entries(entry.branchMap)) {
      const start = loc.start.line
      const end =
        type === 'if' || type === 'switch' ? (conditionEnds.get(start) ?? start) : loc.end.line
      const caseLine =
        type === 'switch' && locations.find(({ start }) => changed.has(start.line))?.start.line
      const line = changed.has(start) ? start : caseLine || edits.find((n) => start < n && n <= end)
      if (!line) continue
      const counts = entry.b[id]
      if (
        !counts?.length ||
        counts.length !== locations.length ||
        counts.some((count) => !Number.isInteger(count) || count < 0)
      ) {
        throw new Error(`Missing branch data for ${file}:${line}`)
      }
      branches.total += counts.length
      const missed = counts.filter((count) => count === 0).length
      branches.covered += counts.length - missed
      if (missed) gaps.push({ file, line, missed })
    }
  }
  const pass =
    covered * 100 >= minimum * total && branches.covered * 100 >= minimum * branches.total
  return { covered, total, branches, gaps, pass }
}

export function browserException(gaps, event, testedHead, specDiff) {
  // A persistent PR label cannot approve subsequent commits or a new base.
  if (
    event.action !== 'labeled' ||
    event.label?.name !== 'coverage:e2e' ||
    !testedHead ||
    event.pull_request?.head?.sha !== testedHead ||
    !gaps.length
  )
    return false
  // Require an explanation for every affected component in an added test line.
  const explanations = new Set()
  for (const line of specDiff().split('\n')) {
    const match = line.match(
      /^\+\s*\/\/ Browser coverage for (src\/(?:components|app\/_components)\/.+\.[jt]sx) — \S.+/
    )
    if (match) explanations.add(match[1])
  }
  return gaps.every(({ file }) => explanations.has(file))
}

function description({ missed }) {
  return missed
    ? `Jest missed ${missed} branch outcome${missed === 1 ? '' : 's'}`
    : 'Changed statement is not covered by Jest'
}

export function annotation(gap, pass) {
  const { file, line } = gap
  const path = file.replace(/[%\r\n:,]/g, encodeURIComponent)
  return `::${pass ? 'warning' : 'error'} file=${path},line=${line}::${description(gap)}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2]
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected a base commit SHA')
  const report = JSON.parse(readFileSync('coverage/coverage-final.json', 'utf8'))
  if (!Object.keys(report).length) throw new Error('Empty Jest coverage report')
  // HEAD is the tested merge commit, so this excludes changes already in the base.
  const diff = (path, ...options) =>
    execFileSync(
      'git',
      ['diff', '--no-renames', '--unified=0', ...options, base, 'HEAD', '--', path],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
    )
  const files = diff('src', '--name-only', '--diff-filter=AMT', '-z').split('\0')
  const result = changedCoverage(files, report, (file) => diff(`:(literal)${file}`))
  const event = process.env.GITHUB_EVENT_PATH
    ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
    : {}
  const exception =
    !result.pass &&
    browserException(result.gaps, event, process.env.TESTED_HEAD, () =>
      diff(':(glob)tests/e2e/**/*.spec.ts', '--diff-filter=AM')
    )
  const pass = result.pass || exception
  const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8')).total
  const score = result.total
    ? `${result.covered}/${result.total} lines (minimum ${minimum}%)`
    : 'No changed executable source lines'
  const message = [
    `Overall line coverage ${summary.lines.pct}%`,
    `Changed source coverage — ${score}`,
    result.branches.total
      ? `Changed branch outcomes — ${result.branches.covered}/${result.branches.total} (minimum ${minimum}%)`
      : 'No changed branches',
    ...(exception
      ? ['UI exception applied. All PR Checks still requires Playwright to pass.']
      : []),
    ...(!pass && event.pull_request?.labels?.some(({ name }) => name === 'coverage:e2e')
      ? ['Review the latest head and reapply coverage:e2e for eligible UI gaps.']
      : []),
    ...result.gaps.map(
      (gap) => `${JSON.stringify(gap.file)} line ${gap.line} — ${description(gap)}`
    ),
  ].join('\n')
  process.stdout.write(`${message}\n`)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message.replace(/^/gm, '    ')}\n`)
  if (process.env.GITHUB_ACTIONS) {
    for (const gap of result.gaps.slice(0, 10)) process.stdout.write(`${annotation(gap, pass)}\n`)
  }
  if (!pass) process.exitCode = 1
}
