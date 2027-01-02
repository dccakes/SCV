import { parseTestDatabaseUrl, workerUrl } from '#tests/db/support/test-database-url'

// Next's Jest preset loads .env, whose DATABASE_URL may be a real database. Replace it, so that
// code importing the app's own Prisma client also lands on this worker's database.
process.env.DATABASE_URL = workerUrl(
  parseTestDatabaseUrl(process.env.TEST_DATABASE_URL),
  process.env.JEST_WORKER_ID ?? '1'
).href
