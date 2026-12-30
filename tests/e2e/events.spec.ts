import { expect, test } from '@playwright/test'

test.describe('Events', () => {
  test('should scroll to the selected event when following View in Events on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 760 })
    // Pick the last card for this browser without changing the shared wedding for other tests.
    const breakfast = { id: 'event-seed-breakfast', name: 'Morning-After Breakfast', date: null }
    await page.route('**/api/trpc/*event.getAllByUserId*', async (route) => {
      const procedures = new URL(route.request().url()).pathname.split('/').pop()?.split(',')
      const response = await route.fetch()
      const batch: unknown[] = await response.json()
      const json = batch.map((result, index) =>
        procedures?.[index] === 'event.getAllByUserId'
          ? { result: { data: { json: [breakfast] } } }
          : result
      )
      await route.fulfill({ response, json })
    })
    await page.goto('/settings')
    await page.getByRole('link', { name: 'View in Events' }).click()
    await expect(page).toHaveURL(/\/events#event-event-seed-breakfast$/)
    await expect(page.getByText(breakfast.name, { exact: true })).toBeInViewport()
  })

  test('should fit the Events toolbar and cards on narrow phones without horizontal scrolling', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await page.goto('/events')
    const main = page.getByRole('main')
    await expect(main.getByRole('button', { name: 'Create Event' })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 720 })
      const overflow = await main.evaluate((element) => element.scrollWidth - element.clientWidth)
      expect(overflow, `Page overflow at ${width}px`).toBeLessThanOrEqual(1)
    }
  })

  test('should keep RSVP controls and counts inside each event card with Etta open', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/events')
    await expect(page.getByRole('button', { name: 'Hide Etta panel' })).toBeVisible()
    const cards = page.locator('.ui-card').filter({ has: page.getByRole('switch') })
    await expect(cards).toHaveCount(3)
    await page.evaluate(() => document.fonts.ready)

    for (const width of [1280, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      for (const card of await cards.all()) {
        await expect(card.getByRole('switch')).toBeVisible()
        await expect(card.getByText('Declined', { exact: true })).toBeVisible()
        const overflow = await card.evaluate((element) => element.scrollWidth - element.clientWidth)
        expect(overflow, `Card overflow at ${width}px`).toBeLessThanOrEqual(1)
      }
    }
  })

  test('should load the events page', async ({ page }) => {
    await page.goto('/events')

    await expect(page).toHaveURL('/events')
    await expect(page.locator('body')).not.toContainText('Application error')
  })

  test('should display seeded events', async ({ page }) => {
    await page.goto('/events')

    const body = page.locator('body')
    // Seed has: Swamp Ceremony, Welcome Feast, Morning-After Breakfast
    await expect(body).toContainText(/swamp ceremony/i)
    await expect(body).toContainText(/welcome feast/i)
    await expect(body).toContainText(/morning-after breakfast/i)
  })

  test('should show event details like venue and date', async ({ page }) => {
    await page.goto('/events')

    const body = page.locator('body')
    // Check venue names from seed data
    await expect(body).toContainText(/old oak grove|far far away|swamp cottage/i)
  })

  test('should display RSVP statistics for events', async ({ page }) => {
    await page.goto('/events')

    const body = page.locator('body')
    // Events have collectRsvp: true, so stats should be visible
    // Look for RSVP-related text like "Attending", counts, or status indicators
    await expect(body).toContainText(/attending|invited|declined|\d+/i)
  })
})
