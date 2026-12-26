import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

/**
 * Connects the calling test file to its worker's database and empties it before each test.
 * Tests in one worker run one at a time, so nothing else writes to the database meanwhile.
 */
export const setupTestDb = (): PrismaClient => {
  // Set to this worker's own database in worker-env.ts.
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  })

  beforeEach(async () => {
    const tables = await db.$queryRaw<Array<{ name: string }>>`
      SELECT quote_ident(tablename) AS name FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
    await db.$executeRawUnsafe(
      `TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY CASCADE`
    )
  })

  afterAll(() => db.$disconnect())

  return db
}
