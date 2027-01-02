/**
 * Repository tests against a real Postgres: `npm run test:db`.
 *
 * Separate from jest.config.ts so the unit suite and the pre-commit hook never need a database.
 * See tests/db/README.md.
 */

import type { Config } from 'jest'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({ dir: './' })

const config: Config = {
  clearMocks: true,
  roots: ['<rootDir>/tests/db'],
  testMatch: ['<rootDir>/tests/db/**/*.test.ts'],
  testEnvironment: 'node',
  globalSetup: '<rootDir>/tests/db/support/global-setup.ts',
  globalTeardown: '<rootDir>/tests/db/support/global-teardown.ts',
  setupFiles: ['<rootDir>/tests/db/support/worker-env.ts'],
  // One database is created per worker, so this also caps the number of databases.
  maxWorkers: 4,
  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/src/$1',
  },
}

export default createJestConfig(config)
