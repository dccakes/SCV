/**
 * Works out which databases the database tests may use. These tests drop databases and truncate
 * tables, so every URL goes through `parseTestDatabaseUrl`, which only accepts a local server and
 * a database name ending in `_test`. `DATABASE_URL` is never read.
 */

/** The `postgres` service in docker-compose.yml, with its default credentials. */
export const DEFAULT_TEST_DATABASE_URL =
  'postgresql://oswp_user:oswp_password@localhost:5433/oswp_test'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const parseTestDatabaseUrl = (value: string | undefined): URL => {
  const url = new URL(value || DEFAULT_TEST_DATABASE_URL)

  if (!['postgresql:', 'postgres:'].includes(url.protocol)) {
    throw new Error('TEST_DATABASE_URL must be a postgresql:// URL')
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(`TEST_DATABASE_URL must point to a local host, got "${url.hostname}"`)
  }
  // Postgres clients let `?host=` override the host checked above.
  if (url.search) {
    throw new Error('TEST_DATABASE_URL must not have query parameters')
  }
  if (!/^\/[a-z0-9_]+_test$/.test(url.pathname)) {
    throw new Error(
      `TEST_DATABASE_URL must name a lowercase database ending in "_test", got "${url.pathname.slice(1)}"`
    )
  }

  return url
}

const withDatabase = (base: URL, name: string): URL => {
  const url = new URL(base)
  url.pathname = `/${name}`
  return url
}

export const databaseName = (url: URL): string => url.pathname.slice(1)

/** Always present, and never the target of a drop, so it can manage the other databases. */
export const adminUrl = (base: URL): URL => withDatabase(base, 'postgres')

/** Migrated once per run, then copied for each worker. */
export const templateUrl = (base: URL): URL => withDatabase(base, `${databaseName(base)}_template`)

export const workerUrl = (base: URL, workerId: string): URL =>
  withDatabase(base, `${databaseName(base)}_worker_${workerId}`)
