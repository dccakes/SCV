import { createTRPCClient, httpBatchLink } from '@trpc/client'
import type { inferRouterOutputs } from '@trpc/server'
import superjson from 'superjson'

import { API_URL } from '@/lib/api-url'
import { authHeaders } from '@/lib/auth-client'
import type { AppRouter } from '~/server/api/root'

type Outputs = inferRouterOutputs<AppRouter>

export type Dashboard = NonNullable<Outputs['dashboard']['getForActiveWorkspace']>

export const api = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({
      url: `${API_URL}/api/trpc`,
      transformer: superjson,
      headers: authHeaders,
      // The session cookie is set by hand, so the platform cookie jar must stay out of it.
      fetch: (url, options) => fetch(url, { ...options, credentials: 'omit' } as RequestInit),
    }),
  ],
})
