'use client'

import { useState } from 'react'

import { respondToConnection } from '~/app/auth/connect/actions'
import { Button } from '~/components/ui/button'
import type { ConnectableWedding } from '~/server/application/mcp-connection'

type ConnectFormProps = {
  appName: string
  query: string
  weddings: ConnectableWedding[]
}

export function ConnectForm({ appName, query, weddings }: ConnectFormProps) {
  // With several weddings, nothing is preselected: a wrong default would be easy to miss.
  const [selected, setSelected] = useState(weddings.length === 1 ? weddings[0]?.organizationId : '')
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const respond = async (organizationId: string | null) => {
    setIsPending(true)
    setError(null)
    try {
      const result = await respondToConnection({ query, organizationId })
      if ('url' in result) {
        window.location.assign(result.url)
        return
      }
      setError(result.error)
    } catch {
      setError('Could not reach the server. Please try again.')
    }
    setIsPending(false)
  }

  return (
    <form
      className='space-y-6'
      onSubmit={(event) => {
        event.preventDefault()
        if (selected) void respond(selected)
      }}
    >
      <fieldset className='space-y-2' disabled={isPending}>
        <legend className='mb-2 font-medium text-sm'>Wedding to connect</legend>
        {weddings.map(({ organizationId, name }) => (
          <label
            key={organizationId}
            className='flex cursor-pointer items-center gap-3 rounded-md border border-border p-3 text-sm has-[:checked]:border-foreground'
          >
            <input
              type='radio'
              name='wedding'
              value={organizationId}
              checked={selected === organizationId}
              onChange={() => setSelected(organizationId)}
            />
            {name}
          </label>
        ))}
      </fieldset>

      {error ? (
        <p role='alert' className='text-destructive text-sm'>
          {error}
        </p>
      ) : null}

      <div className='flex gap-3'>
        <Button type='submit' className='flex-1' disabled={isPending || !selected}>
          {isPending ? 'Connecting…' : `Connect ${appName}`}
        </Button>
        <Button type='button' variant='outline' disabled={isPending} onClick={() => respond(null)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
