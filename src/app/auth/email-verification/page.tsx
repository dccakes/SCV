import { EmailVerificationForm } from '~/components/auth/email-verification-form'
import { type AuthSearchParams, authHandoff, firstValue } from '~/lib/auth-handoff'

export default async function EmailVerificationPage({
  searchParams,
}: {
  searchParams?: Promise<AuthSearchParams>
}) {
  const params = (await searchParams) ?? {}

  return (
    <main className='flex min-h-screen items-center justify-center bg-background px-4 py-8'>
      <EmailVerificationForm email={firstValue(params.email)} handoff={authHandoff(params)} />
    </main>
  )
}
