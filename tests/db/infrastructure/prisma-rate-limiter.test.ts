/**
 * Runs the limiter's SQL against a real Postgres. The mock-based unit tests cannot prove the
 * atomicity this suite checks.
 */

import { setupTestDb } from '#tests/db/support/test-db'
import { PrismaRateLimiter } from '~/server/infrastructure/rate-limit/prisma-rate-limiter'

const db = setupTestDb()

describe('PrismaRateLimiter against Postgres', () => {
  /** Moves a bucket's window start into the past, using the database clock. */
  const backdate = (key: string, seconds: number) =>
    db.$executeRaw`UPDATE rate_limit_buckets
      SET window_start = (now() AT TIME ZONE 'UTC') - make_interval(secs => ${seconds}::double precision)
      WHERE key = ${key}`

  it('counts a concurrent burst exactly: no lost increments on first hit', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 10, windowMs: 60_000 })

    const results = await Promise.all(Array.from({ length: 50 }, () => limiter.consume('burst')))

    expect(results.filter((r) => r.allowed)).toHaveLength(10)
    expect(results.filter((r) => !r.allowed)).toHaveLength(40)
    const row = await db.rateLimitBucket.findUnique({ where: { key: 'burst' } })
    expect(row?.count).toBe(50)
  })

  it('gives every concurrent caller a distinct remaining count', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 20, windowMs: 60_000 })

    const results = await Promise.all(Array.from({ length: 20 }, () => limiter.consume('distinct')))

    const remaining = results.map((r) => r.remaining).sort((a, b) => a - b)
    expect(remaining).toEqual(Array.from({ length: 20 }, (_, i) => i))
  })

  it('reports limit, remaining and a bounded reset time', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 2, windowMs: 60_000 })

    const first = await limiter.consume('shape')
    expect(first).toMatchObject({ allowed: true, limit: 2, remaining: 1, retryAfterMs: 0 })
    expect(first.resetMs).toBeGreaterThan(55_000)
    expect(first.resetMs).toBeLessThanOrEqual(60_000)

    await limiter.consume('shape')
    const blocked = await limiter.consume('shape')
    expect(blocked.allowed).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterMs).toBeGreaterThan(0)
    expect(blocked.retryAfterMs).toBeLessThanOrEqual(60_000)
  })

  it('resets once the window has expired', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 1, windowMs: 60_000 })

    expect((await limiter.consume('expiry')).allowed).toBe(true)
    expect((await limiter.consume('expiry')).allowed).toBe(false)

    // Deterministic: age the row past the window instead of sleeping through it.
    await backdate('expiry', 61)

    const afterExpiry = await limiter.consume('expiry')
    expect(afterExpiry).toMatchObject({ allowed: true, remaining: 0 })
    expect(afterExpiry.resetMs).toBeGreaterThan(55_000)
    const row = await db.rateLimitBucket.findUnique({ where: { key: 'expiry' } })
    expect(row?.count).toBe(1)
  })

  it('still counts a hit just inside the window and resets one exactly at its edge', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 1, windowMs: 60_000 })

    await limiter.consume('edge')
    await backdate('edge', 58)
    expect((await limiter.consume('edge')).allowed).toBe(false)

    // window_start <= now - window resets, so a row aged exactly one window is expired.
    await backdate('edge', 60)
    expect((await limiter.consume('edge')).allowed).toBe(true)
  })

  it('stays exact when a burst arrives across an expiry', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 10, windowMs: 60_000 })
    await limiter.consume('cross')
    await backdate('cross', 120)

    const results = await Promise.all(Array.from({ length: 30 }, () => limiter.consume('cross')))

    expect(results.filter((r) => r.allowed)).toHaveLength(10)
    const row = await db.rateLimitBucket.findUnique({ where: { key: 'cross' } })
    expect(row?.count).toBe(30)
  })

  it('tracks keys independently', async () => {
    const limiter = new PrismaRateLimiter(db, { limit: 1, windowMs: 60_000 })

    expect((await limiter.consume('a')).allowed).toBe(true)
    expect((await limiter.consume('b')).allowed).toBe(true)
    expect((await limiter.consume('a')).allowed).toBe(false)
  })
})
