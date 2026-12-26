import {
  adminUrl,
  DEFAULT_TEST_DATABASE_URL,
  parseTestDatabaseUrl,
  templateUrl,
  workerUrl,
} from '#tests/db/support/test-database-url'

describe('parseTestDatabaseUrl', () => {
  it('uses the docker compose database when no URL is set', () => {
    expect(parseTestDatabaseUrl(undefined).href).toBe(DEFAULT_TEST_DATABASE_URL)
    expect(parseTestDatabaseUrl('').href).toBe(DEFAULT_TEST_DATABASE_URL)
  })

  it.each(['localhost', '127.0.0.1', '[::1]'])('accepts a test database on %s', (host) => {
    const url = `postgresql://user:pass@${host}:5432/oswp_test`

    expect(parseTestDatabaseUrl(url).href).toBe(url)
  })

  it('refuses a remote host', () => {
    expect(() =>
      parseTestDatabaseUrl('postgresql://user:pass@db.example.com:5432/oswp_test')
    ).toThrow(/local host/)
  })

  it.each([
    'host=db.example.com',
    'hostaddr=203.0.113.5',
  ])('refuses a local URL whose query string redirects it with %s', (query) => {
    expect(() =>
      parseTestDatabaseUrl(`postgresql://user:pass@localhost:5432/oswp_test?${query}`)
    ).toThrow(/query parameters/)
  })

  it.each([
    'oswp_db',
    'postgres',
    '',
    'oswp_test_backup',
    'Bad-Name_test',
  ])('refuses the database name "%s"', (name) => {
    expect(() => parseTestDatabaseUrl(`postgresql://user:pass@localhost:5432/${name}`)).toThrow(
      /_test/
    )
  })

  it('refuses a URL that is not Postgres', () => {
    expect(() => parseTestDatabaseUrl('mysql://user:pass@localhost:3306/oswp_test')).toThrow(
      /postgresql/
    )
  })

  it('never prints the password when it refuses a URL', () => {
    expect(() => parseTestDatabaseUrl('postgresql://user:s3cret@db.example.com/oswp_test')).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('s3cret') })
    )
  })
})

describe('derived database URLs', () => {
  const base = parseTestDatabaseUrl('postgresql://user:pass@localhost:5432/oswp_test')

  it('gives the template and every worker a separate database', () => {
    expect(templateUrl(base).pathname).toBe('/oswp_test_template')
    expect(workerUrl(base, '1').pathname).toBe('/oswp_test_worker_1')
    expect(workerUrl(base, '2').pathname).toBe('/oswp_test_worker_2')
  })

  it('uses the maintenance database to create and drop the others', () => {
    expect(adminUrl(base).pathname).toBe('/postgres')
  })
})
