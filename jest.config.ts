/**
 * For a detailed explanation regarding each configuration property, visit:
 * https://jestjs.io/docs/configuration
 */

import type { Config } from 'jest'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({
  dir: './',
})

const config: Config = {
  clearMocks: true,
  collectCoverage: false, // Disable by default, enable with --coverage flag
  collectCoverageFrom: ['src/**/*.{js,jsx,ts,tsx}', '!src/**/*.d.ts', '!src/**/__mocks__/**'],
  coverageDirectory: 'coverage',
  coverageProvider: 'v8',
  coverageReporters: ['json', 'json-summary', 'lcov', 'text', 'html'],
  roots: ['<rootDir>/tests/unit', '<rootDir>/src'],
  testMatch: [
    '<rootDir>/tests/unit/**/*.test.[jt]s?(x)',
    '<rootDir>/tests/unit/**/*.spec.[jt]s?(x)',
  ],
  // Haste otherwise registers every domain's mock barrel under the same name.
  modulePathIgnorePatterns: ['<rootDir>/src/server/domains/[^/]+/__mocks__/index[.]ts$'],
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/tests/unit/setup.ts'],
  moduleDirectories: ['node_modules', '<rootDir>/src'],
  moduleNameMapper: {
    '^tests/(.*)$': '<rootDir>/tests/$1',
    '^~/(.*)$': '<rootDir>/src/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    // ESM-only; see the stub for why.
    '^better-auth/api$': '<rootDir>/tests/unit/stubs/better-auth-api.ts',
  },
}

// nextJest sets transformIgnorePatterns; we extend it to include ESM-only packages
// (copy-anything, is-what) pulled in transitively by superjson → @trpc/server.
export default async () => {
  const cfg = await (createJestConfig(config) as () => Promise<Config>)()

  const esmPackages = [
    // Render guest pages with the real translation catalogs and ICU formatting.
    'next-intl',
    'use-intl',
    'intl-messageformat',
    '@formatjs',
    'geist',
    'copy-anything',
    'is-what',
    'superjson',
    '@react-email',
    'jose',
    // Better Auth and the ESM dependencies used by its request handler.
    'better-auth',
    '@better-auth',
    '@noble',
    'rou3',
    'react-phone-number-input',
    'libphonenumber-js',
    'posthog-node',
    'posthog-js',
    // AI SDK 7 is ESM-only (`ai`, `@ai-sdk/*`) and loads `zod/v4` as ESM.
    'ai',
    '@ai-sdk',
    'zod',
    '@workflow',
    // ESM-only env builder. Transforming these lets `~/env` (src/env.js) be
    // imported transitively in tests — e.g. a client component that pulls in
    // `~/trpc/react` — without per-test mocking.
    '@t3-oss/env-nextjs',
    '@t3-oss/env-core',
  ]
  const pkg = esmPackages.join('|')

  cfg.transformIgnorePatterns = [
    `/node_modules/(?!.pnpm)(?!(${pkg})/)`,
    `/node_modules/.pnpm/(?!(${pkg})@)`,
    '^.+\\.module\\.(css|sass|scss)$',
  ]

  return cfg
}
