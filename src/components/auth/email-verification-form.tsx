'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { OtpSubmitGuard } from '~/components/auth/otp-submit-guard'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { type AuthHandoff, authDestination, authHref } from '~/lib/auth-handoff'

// Better Auth reads the recipient from window.location.search during render.
const AuthForm = dynamic(() => import('@daveyplate/better-auth-ui').then((mod) => mod.AuthForm), {
  ssr: false,
})

const emailSchema = z.object({ email: z.email('Enter a valid email address.') })

function ManualEmailForm({ handoff }: Readonly<{ handoff: AuthHandoff }>) {
  const router = useRouter()
  const form = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  })

  return (
    <form
      className='space-y-4'
      onSubmit={form.handleSubmit(({ email }) => {
        const params = new URLSearchParams({ ...handoff, email })
        router.replace(`/auth/email-verification?${params}`)
      })}
    >
      <Label htmlFor='verification-email'>Email address</Label>
      <Input
        id='verification-email'
        type='email'
        autoComplete='email'
        required
        {...form.register('email')}
      />
      {form.formState.errors.email && <p role='alert'>{form.formState.errors.email.message}</p>}
      <Button type='submit' className='w-full'>
        Continue
      </Button>
    </form>
  )
}

type EmailVerificationFormProps = { email?: string; handoff: AuthHandoff }

export function EmailVerificationForm({ email, handoff }: Readonly<EmailVerificationFormProps>) {
  return (
    <section className='w-full max-w-sm space-y-5 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm'>
      <h1 className='font-semibold text-xl'>Verify your email</h1>
      {emailSchema.safeParse({ email }).success ? (
        <>
          <p className='break-words text-muted-foreground text-sm'>
            Enter the six-digit code sent to {email}.
          </p>
          <OtpSubmitGuard>
            <AuthForm key={email} view='EMAIL_VERIFICATION' redirectTo={authDestination(handoff)} />
          </OtpSubmitGuard>
        </>
      ) : (
        <ManualEmailForm handoff={handoff} />
      )}
      <p className='text-center text-muted-foreground text-sm'>
        <Link
          href={authHref('/auth/sign-in', handoff)}
          className='text-primary underline underline-offset-4'
        >
          Back to sign in
        </Link>
      </p>
    </section>
  )
}
