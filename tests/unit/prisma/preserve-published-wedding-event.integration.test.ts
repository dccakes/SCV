/** @jest-environment node */
import { readFileSync } from 'node:fs'
import { Client } from 'pg'

const connectionString = process.env.WEDDING_EVENT_TEST_DATABASE_URL
const testDb = connectionString ? it : it.skip

testDb(
  'should preserve only previously displayed details for ambiguous wedding sites',
  async () => {
    const db = new Client({ connectionString })
    await db.connect()
    try {
      await db.query(`
      BEGIN;
      SET LOCAL search_path = pg_temp;
      CREATE TEMP TABLE "Website" ("weddingId" text PRIMARY KEY);
      CREATE TEMP TABLE "Event" (
        id text PRIMARY KEY, "weddingId" text, name text, "createdAt" int,
        date date DEFAULT CURRENT_DATE, venue text, "isWeddingEvent" boolean DEFAULT false
      );
      INSERT INTO "Website" VALUES ('legacy'), ('automatic'), ('manual'), ('single'), ('empty'), ('spanish');
      INSERT INTO "Event" (id, "weddingId", name, "createdAt") VALUES
        ('b', 'legacy', 'Walima', 1), ('a', 'legacy', 'Nikah', 1),
        ('c', 'automatic', 'Dinner', 1), ('d', 'automatic', ' Wedding Day ', 2),
        ('e', 'manual', 'Dinner', 1), ('f', 'manual', 'Vows', 2),
        ('g', 'single', 'Our day', 1),
        ('h', 'empty', 'Meetup', 1), ('i', 'empty', 'Party', 2),
        ('j', 'private', 'Lunch', 1), ('k', 'private', 'Brunch', 2),
        ('l', 'spanish', 'Cena', 1), ('m', 'spanish', 'Nuestra Boda', 2);
      UPDATE "Event" SET date = NULL WHERE id = 'h';
      UPDATE "Event" SET "isWeddingEvent" = true WHERE id = 'f';
    `)
      await db.query(
        readFileSync(
          'prisma/migrations/20261230010000_preserve_published_wedding_event/migration.sql',
          'utf8'
        )
      )
      const result = await db.query('SELECT id FROM "Event" WHERE "isWeddingEvent" ORDER BY id')
      expect(result.rows).toEqual([{ id: 'a' }, { id: 'f' }])
    } finally {
      await db.query('ROLLBACK')
      await db.end()
    }
  }
)
