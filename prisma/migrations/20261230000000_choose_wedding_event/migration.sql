ALTER TABLE "Event" ADD COLUMN "isWeddingEvent" BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX "Event_one_wedding_event"
  ON "Event" ("weddingId") WHERE "isWeddingEvent";
