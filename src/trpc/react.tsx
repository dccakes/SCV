'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { httpBatchLink, loggerLink } from '@trpc/client'
import { createTRPCReact } from '@trpc/react-query'
import { useState } from 'react'

import type { AppRouter } from '~/server/api/root'
import { getUrl, transformer } from '~/trpc/shared'

export const api = createTRPCReact<AppRouter>()

export function TRPCReactProvider(
  props: Readonly<{ children: React.ReactNode; weddingId?: string }>
) {
  const [queryClient] = useState(() => new QueryClient())

  const [trpcClient] = useState(() =>
    api.createClient({
      links: [
        loggerLink({
          enabled: (op) =>
            process.env.NODE_ENV === 'development' ||
            (op.direction === 'down' && op.result instanceof Error),
        }),
        httpBatchLink({
          url: getUrl(),
          // Pin to the rendered subtree. A refetch in a stale tab must not retarget its writes.
          headers: props.weddingId ? { 'x-expected-wedding-id': props.weddingId } : undefined,
          transformer,
        }),
      ],
    })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <api.Provider client={trpcClient} queryClient={queryClient}>
        {props.children}
      </api.Provider>
    </QueryClientProvider>
  )
}
