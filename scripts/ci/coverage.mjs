import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const minimum = 80

export function changedCoverage(files, report, diff) {
  let total = 0
  let covered = 0
  const gaps = []
  for (const file of files) {
    if (!/^src\/.*\.[jt]sx?$/.test(file) || /\.d\.ts$|\/__mocks__\//.test(file)) continue
    const entry = report[resolve(file)]
    if (!entry) throw new Error(`Missing coverage for ${file}`)
    const hits = new Map()
    for (const [id, statement] of Object.entries(entry.statementMap)) {
      const line = statement.start.line
      hits.set(line, (hits.get(line) ?? false) || entry.s[id] > 0)
    }
    const missing = []
    for (const match of diff(file).matchAll(/^@@ -[\d,]+ \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(match[1])
      const count = Number(match[2] ?? 1)
      for (let line = start; line < start + count; line++) {
        if (!hits.has(line)) continue
        total++
        if (hits.get(line)) covered++
        else missing.push(line)
      }
    }
    if (missing.length) gaps.push(`${file} lines ${missing.join(', ')}`)
  }
  return { covered, total, gaps, pass: covered * 100 >= minimum * total }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2]
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected a base commit SHA')
  const report = JSON.parse(readFileSync('coverage/coverage-final.json', 'utf8'))
  if (!Object.keys(report).length) throw new Error('Empty Jest coverage report')
  // HEAD is the tested merge commit, so this excludes changes already in the base.
  const git = (...args) =>
    execFileSync('git', ['--literal-pathspecs', 'diff', ...args, base, 'HEAD', '--', 'src'], {
      encoding: 'utf8',
    })
  const files = git('--name-only', '--diff-filter=AMT', '--no-renames', '-z').split('\0')
  const result = changedCoverage(files, report, (file) =>
    execFileSync(
      'git',
      ['--literal-pathspecs', 'diff', '--no-renames', '--unified=0', base, 'HEAD', '--', file],
      { encoding: 'utf8' }
    )
  )
  const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8')).total
  const score = result.total
    ? `${result.covered}/${result.total} lines (minimum ${minimum}%)`
    : 'No changed executable source lines'
  const message = [
    `Overall line coverage ${summary.lines.pct}%`,
    `Changed source coverage — ${score}`,
    ...result.gaps,
  ].join('\n')
  process.stdout.write(`${message}\n`)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${message.replace(/^/gm, '    ')}\n`)
  if (!result.pass) process.exitCode = 1
}
