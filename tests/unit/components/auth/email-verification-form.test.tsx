import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { EmailVerificationForm } from '~/components/auth/email-verification-form'
import { authDestination } from '~/lib/auth-handoff'

const mockReplace = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}))

describe('Email verification', () => {
  it('lets the visitor correct a malformed email from a link', () => {
    render(<EmailVerificationForm email='invalid recipient' handoff={{}} />)
    expect(screen.getByLabelText('Email address')).toBeVisible()
    expect(screen.queryByText(/invalid recipient/)).not.toBeInTheDocument()
  })

  it('keeps the invitation ahead of the proxy callback', () => {
    const redirectTo = '/auth/accept-invitation?invitationId=inv_1'
    expect(authDestination({ redirectTo, callbackUrl: '/dashboard' })).toBe(redirectTo)
  })

  it('preserves query and hash fragments in a callback', () => {
    const callbackUrl = '/dashboard?welcome=1#details'
    expect(authDestination({ callbackUrl })).toBe(callbackUrl)
  })

  it.each([
    undefined,
    'https://attacker.example/path',
    '//attacker.example',
    '/\\attacker.example',
    '/a/..//attacker.example',
    'javascript:alert(1)',
  ])('uses the home page for an invalid or missing destination %s', (target) => {
    expect(authDestination({ redirectTo: target })).toBe('/')
    expect(authDestination({ callbackUrl: target })).toBe('/')
  })

  it('keeps both destinations when going back or entering an email manually', async () => {
    const query =
      'redirectTo=%2Fauth%2Faccept-invitation%3FinvitationId%3Dinv_1&callbackUrl=%2Fevents'
    render(
      <EmailVerificationForm
        handoff={{
          redirectTo: '/auth/accept-invitation?invitationId=inv_1',
          callbackUrl: '/events',
        }}
      />
    )
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      `/auth/sign-in?${query}`
    )
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'person+guest@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        `/auth/email-verification?${query}&email=person%2Bguest%40example.com`
      )
    )
  })
})
