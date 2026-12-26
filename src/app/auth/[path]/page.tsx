import { AuthView } from '@daveyplate/better-auth-ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { OtpSubmitGuard } from '~/components/auth/otp-submit-guard'
import { type AuthSearchParams, authDestination, authHandoff, authHref } from '~/lib/auth-handoff'
import { areSignupsAllowed } from '~/lib/signups'

const SIGNUPS_CLOSED_NOTICE = 'signups-closed'

export default async function AuthPage({
  params,
  searchParams,
}: {
  params: Promise<{ path: string }>
  searchParams?: Promise<AuthSearchParams>
}) {
  const { path } = await params
  const resolvedSearchParams = (await searchParams) ?? {}
  const handoff = authHandoff(resolvedSearchParams)

  if (path === 'sign-up' && !areSignupsAllowed()) {
    const next = new URLSearchParams({ notice: SIGNUPS_CLOSED_NOTICE, ...handoff })
    redirect(`/auth/sign-in?${next.toString()}`)
  }

  const isSignInPath = path === 'sign-in'
  const redirectTo = path === 'sign-out' ? undefined : authDestination(handoff)
  const showDemoAccounts = process.env.NODE_ENV !== 'production'
  const showSignupsClosedNotice =
    isSignInPath && resolvedSearchParams.notice === SIGNUPS_CLOSED_NOTICE

  return (
    <main className='flex min-h-screen items-center justify-center bg-background px-4 py-8'>
      <div className='w-full max-w-md space-y-4'>
        {showSignupsClosedNotice ? (
          <p
            role='status'
            // max-w-sm matches the width of the AuthView card below it, which is left-aligned.
            className='w-full max-w-sm rounded-2xl border border-border bg-card p-4 text-card-foreground text-sm shadow-sm'
          >
            New accounts are not being accepted right now. If you already have an account, sign in
            below.
          </p>
        ) : null}

        <OtpSubmitGuard>
          <AuthView path={path} redirectTo={redirectTo} />
        </OtpSubmitGuard>

        {isSignInPath ? (
          <p className='w-full max-w-sm text-center text-muted-foreground text-sm'>
            Need to verify your email?{' '}
            <Link
              href={authHref('/auth/email-verification', handoff)}
              className='text-primary underline underline-offset-4'
            >
              Enter verification code
            </Link>
          </p>
        ) : null}

        {isSignInPath && showDemoAccounts ? (
          <section className='rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm'>
            <h2 className='font-medium text-sm'>Demo Accounts</h2>
            <p className='mt-1 text-muted-foreground text-xs'>
              Try the seeded wedding demo data with one of these accounts.
            </p>
            <ul className='mt-2 list-disc space-y-1 pl-5 text-xs'>
              <li>
                <span className='font-medium'>shrek@swamp.wed</span>
              </li>
              <li>
                <span className='font-medium'>fiona@swamp.wed</span>
              </li>
              <li>
                <span className='font-medium'>queen.lillian@swamp.wed</span>
              </li>
            </ul>
            <p className='mt-2 text-xs'>Password: password123</p>
          </section>
        ) : null}
      </div>
    </main>
  )
}
