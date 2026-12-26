/** Releases the run lock. The databases stay, so a failed test's data can be inspected. */
export default async function globalTeardown(): Promise<void> {
  await globalThis.__TEST_DB_ADMIN__?.end()
}
