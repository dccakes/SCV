/**
 * Ratchet for .dependency-cruiser-known-violations.json.
 *
 * `npm run lint:arch` ignores violations listed in the baseline, so the baseline must only ever
 * shrink. This script fails when:
 *   - stale: a listed violation no longer exists (it was fixed). Run `npm run lint:arch:baseline`
 *     so it cannot silently come back.
 *   - added: the baseline lists a violation the base branch's baseline did not. Fix the code
 *     instead of baselining it.
 *
 * Usage: node scripts/ci/architecture-baseline.mjs [base-ref]
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { argv, exit, stderr, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'

const BASELINE = '.dependency-cruiser-known-violations.json'

const out = (line) => stdout.write(`${line}\n`)
const err = (line) => stderr.write(`${line}\n`)

const keyOf = (v) => `${v.rule.name}|${v.from}|${v.to}`

export const compareBaseline = ({ baseline, current, base }) => {
  const currentKeys = new Set(current.map(keyOf))
  const stale = baseline.filter((v) => !currentKeys.has(keyOf(v)))
  const baseKeys = base ? new Set(base.map(keyOf)) : null
  const added = baseKeys ? baseline.filter((v) => !baseKeys.has(keyOf(v))) : []
  return { pass: stale.length === 0 && added.length === 0, stale, added }
}

const currentViolations = () => {
  const result = spawnSync(
    'npx',
    ['depcruise', 'src', '--config', '.dependency-cruiser.cjs', '--output-type', 'json'],
    { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 }
  )
  if (!result.stdout) throw new Error(`depcruise produced no output:\n${result.stderr}`)
  return JSON.parse(result.stdout).summary.violations
}

const baseBaseline = (ref) => {
  if (!ref) return null
  try {
    return JSON.parse(
      execFileSync('git', ['show', `${ref}:${BASELINE}`], { encoding: 'utf8', stdio: 'pipe' })
    )
  } catch {
    out(`No ${BASELINE} on ${ref}; skipping the base-branch comparison.`)
    return null
  }
}

const describe = (v) => `  ${v.rule.severity} ${v.rule.name}: ${v.from} → ${v.to}`

const main = () => {
  const result = compareBaseline({
    baseline: JSON.parse(readFileSync(BASELINE, 'utf8')),
    current: currentViolations(),
    base: baseBaseline(argv[2]),
  })

  if (result.stale.length) {
    err(`\n${result.stale.length} baselined violation(s) are fixed. Nice. Lock that in:`)
    err('  npm run lint:arch:baseline\n')
    err(result.stale.map(describe).join('\n'))
  }
  if (result.added.length) {
    err(`\n${result.added.length} violation(s) were added to the baseline.`)
    err('Fix the code instead; see docs/api/architecture-boundaries.md.\n')
    err(result.added.map(describe).join('\n'))
  }
  if (!result.pass) exit(1)
  out('Architecture baseline is up to date and has not grown.')
}

if (argv[1] === fileURLToPath(import.meta.url)) main()
