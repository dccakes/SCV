import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import { expect, test } from '@playwright/test'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

test('an invitee can sign up, resume verification manually, resend and join the workspace', async ({
  page,
}) => {
  const connectionString = process.env.INVITE_TEST_DATABASE_URL
  test.skip(!connectionString, 'Requires the isolated E2E database and local Resend capture server')
  expect(process.env.RESEND_BASE_URL).toBe('http://127.0.0.1:39333')
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
  const id = randomUUID()
  const email = `invitee-${id}@example.com`
  const invitation = `/auth/accept-invitation?invitationId=${id}`
  const signIn = `/auth/sign-in?redirectTo=${encodeURIComponent(invitation)}`
  const codes: string[] = []
  // Capture the actual outgoing messages. Auth, session cookies and membership use the real server.
  const mailbox = createServer(async (request, response) => {
    const message = JSON.parse(await text(request))
    if (message.to?.includes(email) && message.subject === 'Verify your email') {
      const code = message.html.match(/>\s*(\d{6})\s*</)?.[1]
      if (code) codes.push(code)
    }
    response
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ id: randomUUID() }))
  })
  mailbox.listen(39333, '127.0.0.1')
  await once(mailbox, 'listening')
  try {
    await db.organization.create({
      data: {
        id,
        name: 'Invitation test',
        slug: id,
        members: {
          create: {
            id,
            role: 'owner',
            user: {
              create: { id, email: `owner-${id}@example.com`, name: 'Owner', emailVerified: true },
            },
          },
        },
      },
    })
    await db.organizationInvitation.create({
      data: {
        id,
        organizationId: id,
        email,
        role: 'member',
        inviterId: id,
        expiresAt: new Date(Date.now() + 3600_000),
      },
    })

    await page.clock.install()
    await page.goto(invitation)
    await page.getByRole('link', { name: 'Create account to continue' }).click()
    await expect(page.locator('form[novalidate]')).toBeVisible()
    await page.getByLabel('Name').fill('Invited User')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill('a-strong-password-123')
    await page.getByRole('button', { name: 'Create an account' }).click()
    await expect(page.getByLabel('Email Code')).toBeVisible()
    expect(new URL(page.url()).searchParams.get('redirectTo')).toBe(invitation)
    await expect.poll(() => codes.length).toBe(1)

    await page.getByRole('link', { name: 'Back to sign in' }).click()
    await expect(page).toHaveURL(signIn)
    await page.getByRole('link', { name: 'Enter verification code' }).click()
    await page.getByLabel('Email address').fill(email)
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByLabel('Email Code')).toBeVisible()
    await page.clock.runFor(31_000)
    await page.getByRole('button', { name: /resend verification/i }).click()
    await expect.poll(() => codes.length).toBe(2)
    const resentCode = codes[1]
    if (!resentCode) throw new Error('Missing code in the second verification email')
    await page.getByLabel('Email Code').fill(resentCode)
    await expect(page).toHaveURL(invitation)
    await page.getByRole('button', { name: 'Accept', exact: true }).click()
    await expect
      .poll(() =>
        db.member.count({
          where: { organizationId: id, user: { email, emailVerified: true } },
        })
      )
      .toBe(1)
  } finally {
    mailbox.close()
    await db.organization.deleteMany({ where: { id } })
    await db.user.deleteMany({ where: { OR: [{ id }, { email }] } })
    await db.$disconnect()
  }
})
