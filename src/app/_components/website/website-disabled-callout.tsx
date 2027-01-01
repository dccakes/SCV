'use client'

import Link from 'next/link'

import { useCanEdit } from '~/components/contexts/workspace-capabilities-context'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card'

export function WebsiteDisabledCallout() {
  const canEdit = useCanEdit()

  return (
    <Card className='border-border/80 border-dashed bg-card/80'>
      <CardHeader className='space-y-3'>
        <p className='font-mono text-[0.62rem] text-foreground/45 uppercase tracking-[0.18em]'>
          Website Builder Disabled
        </p>
        <CardTitle className='font-display text-3xl text-foreground'>
          {canEdit
            ? 'Turn on the public wedding website plugin to start editing.'
            : 'The wedding website has not been turned on yet.'}
        </CardTitle>
      </CardHeader>
      {canEdit ? (
        <CardContent className='space-y-5'>
          <p className='max-w-2xl font-sans text-muted-foreground text-sm leading-6'>
            Once enabled, this workspace will get a dedicated wedding website editor and a shareable
            guest-facing URL.
          </p>
          <Button asChild>
            <Link href='/settings#plugins'>Open Plugins Settings</Link>
          </Button>
        </CardContent>
      ) : null}
    </Card>
  )
}
