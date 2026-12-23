import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const read = (path: string): string => readFileSync(join(root, path), 'utf8')

const listFiles = (dir: string, extensions: ReadonlyArray<string>): string[] =>
  readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => extensions.some((extension) => file.endsWith(extension)))
    .map((file) => join(dir, file))

const publicCopy = [
  'README.md',
  'CONTRIBUTING.md',
  'NOTICE.md',
  'package.json',
  'docs/index.md',
  'docs/self-hosting.md',
  'docs/landing/index.html',
  ...listFiles('content', ['.mdx']),
  ...listFiles('src', ['.ts', '.tsx']),
]

const matching = (pattern: RegExp): string[] =>
  publicCopy.filter((path) => pattern.test(read(path)))

describe('licensing', () => {
  it('ships the AGPL-3.0 and declares it in package.json', () => {
    expect(read('LICENSE')).toMatch(/^GNU AFFERO GENERAL PUBLIC LICENSE\nVersion 3/)
    expect(JSON.parse(read('package.json'))).toHaveProperty('license', 'AGPL-3.0-only')
  })

  it('never claims a different project license', () => {
    expect(
      matching(
        /\bFSL\b|fsl\.software|PolyForm|non-?commercial|source-available|rights are reserved/i
      )
    ).toEqual([])
  })

  it('states the section 7 attribution, origin, and trademark terms', () => {
    const notice = read('NOTICE.md')

    expect(notice).toContain('Based on OSWP by Diego Carvallo')
    expect(notice).toContain('7(b)')
    expect(notice).toContain('7(c)')
    expect(notice).toContain('7(e)')
  })

  it('points readers and contributors to the terms', () => {
    expect(read('README.md')).toContain('](NOTICE.md)')
    expect(read('CONTRIBUTING.md')).toMatch(/relicense/)
    expect(read('.github/pull_request_template.md')).toContain('contribution terms')
  })

  it('keeps the MIT notice for the code OSWP was built from', () => {
    const notices = read('THIRD_PARTY_NOTICES.md')

    expect(notices).toContain('Copyright (c) 2024 Kenny Zhou')
    expect(notices).toContain('The above copyright notice and this permission notice')
  })
})
