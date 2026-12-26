# Database tests

Repository tests that run against a real Postgres. They prove what mocks cannot: that queries stay
inside one wedding, that writes land, and that locks hold when requests arrive together.

```bash
docker compose up -d --wait postgres
npm run test:db
npm run test:db -- tests/db/domains/seating.repository.test.ts   # one file
```

They run on every pull request, and locally when you ask. The pre-commit hook does not run them.

## How it works

1. `support/global-setup.ts` migrates one template database, then copies it for each Jest worker.
2. `setupTestDb()` connects a test file to its worker's copy and empties every table before each test.
3. Files run in parallel in separate databases. Tests in one worker run one at a time, so they never
   race each other.

Migrations that insert rows leave nothing behind, because the tables are emptied. Create the data
each test needs with `support/factories.ts`.

The databases stay after a run, so you can inspect a failure. The next run recreates them.

## Which database it uses

The default is the `postgres` service in `docker-compose.yml`. Your development database on that
server is not touched. Set `TEST_DATABASE_URL` to use another server. It must be a local host and a
database name ending in `_test`. Anything else is refused, and `DATABASE_URL` is never used.

## What belongs here

Repository queries, constraints, transactions and locks. Business rules belong in `tests/unit`.
