import { readFileSync } from 'node:fs'
import { relative } from 'node:path'
import ts from 'typescript'

const baseline = JSON.parse(readFileSync('scripts/ci/unit-type-errors.json', 'utf8'))
const config = ts.getParsedCommandLineOfConfigFile(
  'tsconfig.test.json',
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (error) => {
      throw new Error(String(error.messageText))
    },
  }
)
if (
  !config.fileNames.some((file) => file.includes('/tests/unit/')) ||
  !config.fileNames.some((file) => file.includes('/tests/e2e/'))
) {
  throw new Error('Expected both unit and browser tests in tsconfig.test.json')
}

const program = ts.createProgram(config.fileNames, config.options)
const byFile = new Map()
for (const error of [...config.errors, ...ts.getPreEmitDiagnostics(program)]) {
  const path = error.file ? relative(process.cwd(), error.file.fileName).replaceAll('\\', '/') : ''
  if (!byFile.has(path)) byFile.set(path, [])
  byFile.get(path).push(error)
}

// Limit legacy debt to the exact unit test files where it was found.
// New files, configuration errors and all browser tests have no allowance.
let existing = 0
for (const [path, errors] of byFile) {
  const allowed = path.startsWith('tests/unit/') ? (baseline[path] ?? 0) : 0
  if (errors.length > allowed) {
    process.stderr.write(
      ts.formatDiagnostics(errors, {
        getCurrentDirectory: ts.sys.getCurrentDirectory,
        getCanonicalFileName: (name) => name,
        getNewLine: () => '\n',
      })
    )
    process.exitCode = 1
  } else {
    existing += errors.length
  }
}
process.stdout.write(
  `Checked ${config.fileNames.length} test project files. ${existing} existing unit test diagnostics within baseline.\n`
)
