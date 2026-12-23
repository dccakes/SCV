import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export function advisories(report) {
  if (report.auditReportVersion !== 2 || report.error || !report.vulnerabilities) {
    throw new Error('Invalid npm audit response')
  }
  const findings = new Set()
  for (const [name, entry] of Object.entries(report.vulnerabilities)) {
    // Strings refer to another affected package. Count its advisory once.
    for (const issue of entry.via) {
      if (typeof issue !== 'string' && ['high', 'critical'].includes(issue.severity)) {
        findings.add(`${name} ${issue.url ?? issue.source}`)
      }
    }
  }
  return findings
}

function audit(ref) {
  // Read only manifests from each revision. Never install PR dependencies or load its .npmrc.
  const cwd = mkdtempSync(join(tmpdir(), 'scv-audit-'))
  try {
    for (const file of ['package.json', 'package-lock.json']) {
      writeFileSync(
        join(cwd, file),
        execFileSync('git', ['show', `${ref}:${file}`], { maxBuffer: 16 * 1024 * 1024 })
      )
    }
    const result = spawnSync(
      'npm',
      [
        'audit',
        '--json',
        '--package-lock-only',
        '--ignore-scripts',
        '--legacy-peer-deps',
        '--registry=https://registry.npmjs.org',
      ],
      { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
    )
    if (result.error || ![0, 1].includes(result.status)) throw new Error('npm audit failed')
    return advisories(JSON.parse(result.stdout))
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2]
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected a base commit SHA')
  const changes = execFileSync('git', [
    'diff',
    '--name-only',
    base,
    'HEAD',
    '--',
    'package.json',
    'package-lock.json',
  ])
  if (!changes.length) {
    process.stdout.write('No npm manifest changes.\n')
  } else {
    const before = audit(base)
    const after = audit('HEAD')
    const added = [...after].filter((issue) => !before.has(issue))
    process.stdout.write(
      `High or critical npm advisories: ${before.size} on base, ${after.size} on PR, ${added.length} new.\n`
    )
    if (added.length) throw new Error(`New high or critical advisories:\n${added.join('\n')}`)
  }
}
