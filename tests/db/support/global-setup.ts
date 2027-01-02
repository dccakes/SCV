import { execFileSync } from 'node:child_process'
import type { Config } from 'jest'
import { Client } from 'pg'

import {
  adminUrl,
  databaseName,
  parseTestDatabaseUrl,
  templateUrl,
  workerUrl,
} from '#tests/db/support/test-database-url'

/** Arbitrary, but must stay the same so that every run competes for the same lock. */
const RUN_LOCK_ID = 727_274

const connect = async (url: URL): Promise<Client> => {
  const client = new Client({ connectionString: url.href })
  try {
    await client.connect()
  } catch (cause) {
    throw new Error(
      `Could not connect to the test Postgres at ${url.host}. Start it with "docker compose up -d --wait postgres", or set TEST_DATABASE_URL.`,
      { cause }
    )
  }
  return client
}

const migrate = (url: URL): void => {
  try {
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url.href },
      stdio: 'pipe',
    })
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer }
    throw new Error(`Migrating the test database failed:\n${stdout ?? ''}${stderr ?? ''}`)
  }
}

/** Migrates one template database, then copies it so that no two workers share data. */
export default async function globalSetup(globalConfig: Config): Promise<void> {
  const base = parseTestDatabaseUrl(process.env.TEST_DATABASE_URL)
  const admin = await connect(adminUrl(base))

  // Held until teardown closes this connection. A second run would drop the databases in use here.
  const { rows } = await admin.query<{ locked: boolean }>(
    'SELECT pg_try_advisory_lock($1) AS locked',
    [RUN_LOCK_ID]
  )
  if (!rows[0]?.locked) {
    await admin.end()
    throw new Error('Another database test run is using this Postgres server. Wait for it to end.')
  }
  globalThis.__TEST_DB_ADMIN__ = admin

  const recreate = async (url: URL, template?: URL): Promise<void> => {
    const name = databaseName(url)
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
    await admin.query(
      `CREATE DATABASE "${name}"${template ? ` TEMPLATE "${databaseName(template)}"` : ''}`
    )
  }

  const template = templateUrl(base)
  await recreate(template)
  migrate(template)

  for (let worker = 1; worker <= Number(globalConfig.maxWorkers); worker++) {
    await recreate(workerUrl(base, String(worker)), template)
  }
}
