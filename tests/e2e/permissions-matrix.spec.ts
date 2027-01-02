import { expect, test } from '@playwright/test'

async function loginAsSeedUser(page: import('@playwright/test').Page, email: string) {
  await page.goto('/auth/sign-in')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('password123')
  await page.getByRole('button', { name: 'Login' }).click()
}

test.describe('Permissions Matrix Smoke', () => {
  test('owner session can access protected management pages', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/dashboard')
    await expect(page).toHaveURL('/dashboard')

    await page.goto('/events')
    await expect(page).toHaveURL('/events')

    await page.goto('/guest-list')
    await expect(page).toHaveURL('/guest-list')

    await page.goto('/vendors')
    await expect(page).toHaveURL('/vendors')

    await page.goto('/settings', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page).toHaveURL('/settings')
  })

  test('unauthenticated users are blocked from protected pages', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const page = await context.newPage()

    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/auth\/sign-in\?callbackUrl=%2Fdashboard$/)

    await page.goto('/events')
    await expect(page).toHaveURL(/\/auth\/sign-in\?callbackUrl=%2Fevents$/)

    await page.goto('/guest-list')
    await expect(page).toHaveURL(/\/auth\/sign-in\?callbackUrl=%2Fguest-list$/)

    await page.goto('/vendors')
    await expect(page).toHaveURL(/\/auth\/sign-in\?callbackUrl=%2Fvendors$/)

    await page.goto('/settings')
    await expect(page).toHaveURL(/\/auth\/sign-in\?callbackUrl=%2Fsettings$/)

    await context.close()
  })

  test('member session can still access planning pages', async ({ browser }) => {
    test.setTimeout(60_000)
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const page = await context.newPage()

    await loginAsSeedUser(page, 'fiona@swamp.wed')
    await page.waitForURL('/dashboard', { timeout: 15_000 })
    await expect(page).toHaveURL('/dashboard')

    await page.goto('/events')
    await expect(page).toHaveURL('/events')

    await page.goto('/guest-list')
    await expect(page).toHaveURL('/guest-list')

    await page.goto('/vendors')
    await expect(page).toHaveURL('/vendors')

    await page.goto('/settings', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page).toHaveURL('/settings')

    await context.close()
  })

  test('viewer session can read planning pages but sees the view-only banner', async ({
    browser,
  }) => {
    test.setTimeout(60_000)
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const page = await context.newPage()

    await loginAsSeedUser(page, 'queen.lillian@swamp.wed')
    await page.waitForURL('/dashboard', { timeout: 15_000 })
    await expect(page.getByRole('status')).toContainText('View-only access')

    const pages = [
      '/events',
      '/guest-list',
      '/vendors',
      '/budget',
      '/checklist',
      '/seating',
      '/mood-board',
    ]
    for (const path of pages) {
      await page.goto(path)
      await expect(page).toHaveURL(path)
      await expect(page.getByText('View-only access.')).toBeVisible()
    }

    // The mood board opens without the bar for adding links and images.
    await expect(page.getByRole('heading', { name: 'Mood Board' })).toBeVisible()
    await expect(page.getByLabel(/Paste a link/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Upload images' })).toHaveCount(0)

    await page.goto('/seating')
    await expect(page.getByRole('combobox', { name: 'Event' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0)

    // Write controls are hidden, and disabled where the value is still worth showing.
    await page.goto('/guest-list')
    await expect(page.getByRole('button', { name: /^Select .* household$/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add Guest' })).toHaveCount(0)
    await page
      .getByRole('button', { name: /^Select .* household$/ })
      .first()
      .click()
    await expect(page.getByRole('button', { name: 'Close guest details' })).toBeVisible()
    await expect(page.getByRole('button', { name: /invitation (as )?sent/i })).toHaveCount(0)

    await page.goto('/settings', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page).toHaveURL('/settings')
    await expect(page.getByLabel('Couple name order')).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Save Changes' })).toHaveCount(0)

    // The server refuses writes even when the UI is bypassed. Name the wedding as the app does, so
    // the refusal comes from the role and not from the stale-tab guard (409).
    const workspace = await (await page.request.get('/api/trpc/wedding.getWorkspace')).json()
    const headers = { 'x-expected-wedding-id': workspace.result.data.json.weddingId }
    const writes = [
      { path: 'vendor.setRating', input: { vendorId: 'vendor-seed-venue', stars: 1 } },
      { path: 'wedding.updateDetails', input: { nameOrder: 'GROOM_FIRST' } },
      { path: 'moodBoard.addLink', input: { url: 'https://www.pinterest.com/pin/42/' } },
      { path: 'moodBoard.setFeedback', input: { itemId: 'any', reaction: 'LOVE', note: '' } },
      { path: 'moodBoard.deleteItem', input: { itemId: 'any' } },
      { path: 'messaging.createPairingToken', input: { channel: 'telegram' } },
    ]
    for (const { path, input } of writes) {
      const response = await page.request.post(`/api/trpc/${path}`, {
        data: { json: input },
        headers,
      })
      expect(response.status(), path).toBe(403)
    }

    // Reading everything must not include credentials: these open public routes that can write.
    const secrets = /selfFillToken|inviteCode|"password\\?":\\?"/
    const payloads = [
      '/api/trpc/wedding.getActive',
      '/api/trpc/wedding.getByUserId',
      '/api/trpc/website.getByUserId',
      '/api/trpc/dashboard.getForActiveWorkspace',
      '/dashboard',
      '/guest-list',
      '/website',
      '/settings',
    ]
    for (const path of payloads) {
      const response = await page.request.get(path)
      expect(response.status(), path).toBe(200)
      expect(await response.text(), path).not.toMatch(secrets)
    }

    // Only roles that can invite may see who has been invited.
    const invitations = await page.request.get('/api/auth/organization/list-invitations')
    expect(invitations.status()).toBe(403)
    const organization = await page.request.get('/api/auth/organization/get-full-organization')
    expect((await organization.json()).invitations).toEqual([])

    await context.close()
  })

  test('public RSVP route remains accessible without auth', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    const page = await context.newPage()

    await page.goto('/w/shrek-fiona/rsvp')
    await expect(page).toHaveURL('/w/shrek-fiona/rsvp')
    await expect(page.getByRole('button', { name: 'FIND YOUR INVITATION' })).toBeVisible()

    await context.close()
  })

  test('dashboard renders manage RSVPs CTA on the RSVP card', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByRole('link', { name: 'Manage RSVPs →' })).toHaveAttribute(
      'href',
      '/guest-list'
    )
  })
})
