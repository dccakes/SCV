import type { Client } from 'pg'

declare global {
  var __TEST_DB_ADMIN__: Client | undefined
}
