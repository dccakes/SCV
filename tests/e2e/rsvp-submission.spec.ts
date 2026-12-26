import { expect, type Page, test } from '@playwright/test'

// Seed self-registration link (prisma/seed-fixture.json)
const JOIN_PATH = '/join/5a3c0f1e2b4d6a8c9e0f1a2b3c4d5e6f'

const answers: Record<string, 'Accept' | 'Decline'> = {
  'Swamp Ceremony': 'Decline',
  'Welcome Feast': 'Accept',
  'Morning-After Breakfast': 'Accept',
}

// Answers whichever event is on screen, so the test does not depend on the order of the events
const answerNextEvent = async (page: Page) => {
  const heading = page.getByRole('heading', { name: new RegExp(Object.keys(answers).join('|')) })
  await expect(heading).toBeVisible()
  const eventName = await heading.innerText()
  const answer = answers[eventName]
  if (!answer) throw new Error(`No answer planned for "${eventName}"`)

  await page.getByRole('button', { name: answer, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  // Wait for the next step, so the same event isn't read twice
  await expect(page.getByRole('heading', { name: eventName })).toBeHidden()

  if (eventName === 'Welcome Feast') {
    await expect(
      page.getByRole('heading', { name: 'Choose your feast meal preference' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Fish' }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
  }
}

test('a guest can register, RSVP without an account and the couple sees the answers', async ({
  browser,
  page: couplePage,
}) => {
  test.setTimeout(60_000)
  // A new guest per run: other specs bulk-change the invitations of the seed guests
  const lastName = `Hood ${Date.now()}`
  const guestName = `Robin ${lastName}`
  const guestContext = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const guestPage = await guestContext.newPage()

  await test.step('the guest registers through the shared link', async () => {
    await guestPage.goto(JOIN_PATH)
    await guestPage.getByLabel(/first name/i).fill('Robin')
    await guestPage.getByLabel(/last name/i).fill(lastName)
    await guestPage.getByLabel(/email/i).fill(`robin.hood.${Date.now()}@swamp.wed`)
    await guestPage.locator('button[type="submit"]').click()
    await expect(guestPage.getByText("You're on the list!")).toBeVisible()
  })

  await test.step('the guest finds their invitation by name', async () => {
    await guestPage.goto('/w/shrek-fiona/rsvp')
    await guestPage.getByPlaceholder('First and last name').fill(guestName)
    await guestPage.getByRole('button', { name: 'FIND YOUR INVITATION' }).click()
    await expect(guestPage.getByRole('radio', { name: guestName })).toBeChecked()
    await guestPage.getByRole('button', { name: 'Continue' }).click()
  })

  await test.step('the guest answers for each event and sends the RSVP', async () => {
    for (const _ of Object.keys(answers)) await answerNextEvent(guestPage)

    await expect(guestPage.getByRole('heading', { name: /accessibility needs/i })).toBeVisible()
    await guestPage.getByRole('button', { name: 'Skip' }).click()

    await guestPage.getByRole('button', { name: 'SEND RSVP' }).click()
    await expect(guestPage.getByRole('heading', { name: /all set!/i })).toBeVisible()
    await guestContext.close()
  })

  await test.step('the couple sees the answers in the guest list', async () => {
    await couplePage.goto('/guest-list')
    await couplePage.getByRole('button', { name: `Select ${guestName} household` }).click()

    const drawer = couplePage.getByRole('dialog')
    const eventRow = (eventName: string) =>
      drawer.getByRole('listitem').filter({ hasText: eventName }).filter({ hasText: guestName })

    await expect(eventRow('Swamp Ceremony').getByRole('combobox')).toHaveText('Declined')
    await expect(eventRow('Welcome Feast').getByRole('combobox')).toHaveText('Attending')
    await expect(eventRow('Morning-After Breakfast').getByRole('combobox')).toHaveText('Attending')
    await expect(drawer.getByText('Fish')).toBeVisible()
  })
})
