import { defineConfig, devices } from '@playwright/test'

const shard = process.env.E2E_SHARD
const PORT = shard === '2' ? 3001 : 3000
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './tests/e2e',
  // Keep tests that share fixtures in the same file on one shard.
  fullyParallel: !shard,
  outputDir: shard ? `test-results/shard-${shard}` : 'test-results',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? [
        [
          'html',
          {
            open: 'never',
            outputFolder: shard ? `playwright-report/shard-${shard}` : 'playwright-report',
          },
        ],
        ['github'],
      ]
    : 'html',
  timeout: 30_000,
  expect: { timeout: 10_000 },

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    // Setup project that authenticates and saves state
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    // Tests that require authentication
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: process.env.E2E_AUTH_FILE ?? 'tests/e2e/.auth/user.json',
      },
      testIgnore: /.*\.public\.spec\.ts/,
      dependencies: ['setup'],
    },
    // Tests that run without authentication (public pages)
    {
      name: 'public',
      testMatch: /.*\.public\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: { cookies: [], origins: [] },
      },
    },
  ],

  webServer: {
    command: process.env.CI
      ? 'node .next/standalone/server.js'
      : 'mkdir -p .next/standalone/.next/static && cp -R .next/static/. .next/standalone/.next/static && node .next/standalone/server.js',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NODE_ENV: 'test',
      PORT: String(PORT),
      HOSTNAME: 'localhost',
    },
  },
})
