import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { ConnectForm } from '~/app/auth/connect/connect-form'
import { auth } from '~/lib/auth'
import { MCP_CONNECT_PATH } from '~/lib/mcp/config'
import {
  describeDestination,
  getReauthorizeUrl,
  isExpired,
  toQuery,
} from '~/lib/mcp/connect-request'
import { mcpConnectionService } from '~/server/application/mcp-connection'

export const metadata: Metadata = { title: 'Connect an app', robots: { index: false } }

type ConnectPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** Where someone approves an assistant such as Claude and picks the wedding it can use. */
export default async function ConnectPage({ searchParams }: ConnectPageProps) {
  const query = toQuery(await searchParams)
  const clientId = query.get('client_id')
  const destination = describeDestination(query.get('redirect_uri'))

  if (!clientId || !destination || isExpired(query)) {
    return (
      <Shell title='This connection request has expired'>
        <p>Go back to the app you were connecting and start again.</p>
      </Shell>
    )
  }

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect(`/auth/sign-in?redirectTo=${encodeURIComponent(`${MCP_CONNECT_PATH}?${query}`)}`)
  }

  const reauthorizeUrl = getReauthorizeUrl(query)
  if (reauthorizeUrl) redirect(reauthorizeUrl)

  const [name, weddings] = await Promise.all([
    mcpConnectionService.getClientName(clientId),
    mcpConnectionService.listWeddings(session.user.id),
  ])
  const appName = name ?? 'this app'

  if (weddings.length === 0) {
    return (
      <Shell title='No wedding to connect yet'>
        <p>
          You are signed in as {session.user.email}, which cannot plan a wedding yet. Create one,
          accept your invitation or ask the couple for planning access, then connect again.
        </p>
      </Shell>
    )
  }

  return (
    <Shell title={`Connect ${appName} to your wedding`}>
      <div className='space-y-3'>
        <p>
          {appName} will be able to see and change your guests, RSVPs, events, tasks, vendors and
          budget. That includes contact details and answers such as allergies.
        </p>
        <p>It has the same access as your own role. It cannot delete anything or send messages.</p>
        <p className='text-muted-foreground'>
          Signed in as {session.user.email}. You will be sent to {destination}. Only continue if you
          started this yourself.
        </p>
      </div>
      <ConnectForm appName={appName} query={query.toString()} weddings={weddings} />
    </Shell>
  )
}

const Shell = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className='flex min-h-screen items-center justify-center bg-background px-4 py-8'>
    <div className='w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6 text-card-foreground text-sm shadow-sm'>
      <h1 className='font-semibold text-xl'>{title}</h1>
      {children}
    </div>
  </main>
)
