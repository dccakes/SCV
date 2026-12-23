import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const minimum = 80

// Istanbul omits files that have no runtime output. Never infer this from a
// filename, since even a types module can contain a runtime enum or constant.
function emitsCode(file, source) {
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      removeComments: true,
    },
  })
  return !['', 'export {};'].includes(outputText.trim())
}

export function changedCoverage(files, report, diff, read = (file) => readFileSync(file, 'utf8')) {
  let total = 0
  let covered = 0
  const gaps = []
  for (const file of files) {
    if (!/^src\/.*\.[jt]sx?$/.test(file) || /\.d\.ts$|\/__mocks__\//.test(file)) continue
    const entry = report[resolve(file)]
    if (!entry || !Object.keys(entry.statementMap).length) {
      if (!emitsCode(file, read(file))) continue
      throw new Error(`Missing coverage for ${file}`)
    }
    const hits = new Map()
    for (const [id, statement] of Object.entries(entry.statementMap)) {
      const line = statement.start.line
      hits.set(line, (hits.get(line) ?? false) || entry.s[id] > 0)
    }
    for (const match of diff(file).matchAll(/^@@ -[\d,]+ \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(match[1])
      const count = Number(match[2] ?? 1)
      for (let line = start; line < start + count; line++) {
        if (!hits.has(line)) continue
        total++
        if (hits.get(line)) covered++
        else gaps.push({ file, line })
      }
    }
  }
  return { covered, total, gaps, pass: covered * 100 >= minimum * total }
}

export function browserException(gaps, labels, specDiff) {
  if (!labels?.some(({ name }) => name === 'coverage:e2e') || !gaps.length) return false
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

export function annotation({ file, line }, pass) {
  const path = file.replace(/[%\r\n:,]/g, encodeURIComponent)
  return `::${pass ? 'warning' : 'error'} file=${path},line=${line}::Changed line is not covered by Jest`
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
    browserException(result.gaps, event.pull_request?.labels, () =>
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
    ...(exception
      ? ['UI exception applied. All PR Checks still requires Playwright to pass.']
      : []),
    ...result.gaps.map(({ file, line }) => `${JSON.stringify(file)} line ${line}`),
  ].join('\n')
  process.stdout.write(`${message}\n`)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message.replace(/^/gm, '    ')}\n`)
  if (process.env.GITHUB_ACTIONS) {
    for (const gap of result.gaps.slice(0, 10)) process.stdout.write(`${annotation(gap, pass)}\n`)
  }
  if (!pass) process.exitCode = 1
}
