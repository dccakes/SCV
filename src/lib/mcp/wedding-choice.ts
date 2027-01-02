import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Carries the wedding picked on the approval page into Better Auth's OAuth callbacks,
 * which only receive the user and session. The alternative, storing it as the session's
 * active organization, would switch the wedding open in the user's other tabs.
 */
const storage = new AsyncLocalStorage<{ organizationId: string }>()

export const withWeddingChoice = <T>(organizationId: string, run: () => Promise<T>): Promise<T> =>
  storage.run({ organizationId }, run)

export const getWeddingChoice = (): string | undefined => storage.getStore()?.organizationId
