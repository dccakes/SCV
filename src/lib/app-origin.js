// Next.js inlines the public URL at build time. The same local build can
// serve multiple Playwright shards, each with its own port and database.
/** @param {string | undefined} configured */
export function resolveAppOrigin(configured) {
  if (configured !== 'http://localhost:3000') return configured
  if (typeof window !== 'undefined') {
    return window.location.hostname === 'localhost' ? window.location.origin : configured
  }
  return process.env.PORT ? `http://localhost:${process.env.PORT}` : configured
}
