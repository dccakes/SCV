-- Preserve details guests could already see before automatic name matching.
-- Only existing websites with ambiguous schedules need a one-time selection.
-- The previous public query ordered by creation time and then event ID.
WITH schedules AS (
  SELECT e.id, e.date, e.venue,
    row_number() OVER (PARTITION BY e."weddingId" ORDER BY e."createdAt", e.id) AS position,
    count(*) OVER (PARTITION BY e."weddingId") AS event_count,
    bool_or(e."isWeddingEvent" OR lower(btrim(e.name)) IN (
      'wedding day', 'día de la boda', 'dia de la boda', 'ceremony', 'ceremonia',
      'wedding', 'wedding ceremony', 'wedding & reception', 'wedding and reception',
      'boda', 'nuestra boda', 'ceremonia de boda', 'boda y recepción', 'boda y recepcion'
    )) OVER (PARTITION BY e."weddingId") AS has_match
  FROM "Event" e
  JOIN "Website" w ON w."weddingId" = e."weddingId"
)
UPDATE "Event" e
SET "isWeddingEvent" = true
FROM schedules s
WHERE e.id = s.id AND s.position = 1 AND s.event_count > 1 AND NOT s.has_match
  AND (s.date IS NOT NULL OR nullif(btrim(s.venue), '') IS NOT NULL);
