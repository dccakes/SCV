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
  'COMMERCIAL-LICENSE.md',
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
  it('ships the PolyForm Noncommercial license', () => {
    const license = read('LICENSE')

    expect(license).toMatch(/^# PolyForm Noncommercial License 1\.0\.0/)
    expect(license).toContain('Required Notice: Copyright (c) 2025-present Diego Carvallo')
  })

  it('declares the same license in package.json', () => {
    expect(JSON.parse(read('package.json'))).toHaveProperty(
      'license',
      'PolyForm-Noncommercial-1.0.0'
    )
  })

  it('keeps the MIT notice for the code OSWP was built from', () => {
    const notices = read('THIRD_PARTY_NOTICES.md')

    expect(notices).toContain('Copyright (c) 2024 Kenny Zhou')
    expect(notices).toContain('The above copyright notice and this permission notice')
  })

  it('never claims a different project license', () => {
    expect(matching(/\bFSL\b|fsl\.software|\bAGPL|Affero/)).toEqual([])
  })

  it('never describes the project as open source outside its name', () => {
    const claim =
      /free (and|&amp;) open source|(is|it|OSWP) (free, )?(an )?open[- ]source|open source (also )?means|modern, open-source/i

    expect(matching(claim)).toEqual([])
  })
})
