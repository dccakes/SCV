import { expect, test } from '@playwright/test'

test.describe('Mood board', () => {
  test.beforeEach(async ({ page }) => {
    // The test covers our page, not Pinterest's uptime.
    await page.route('https://assets.pinterest.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>Pin</p>' })
    )
    await page.goto('/mood-board')
  })

  test('adds a Pinterest pin, notes what the couple likes, and removes it', async ({ page }) => {
    const pinId = String(Date.now())
    await page.getByLabel(/Paste a link/).fill(`https://www.pinterest.com/pin/${pinId}/?utm=x`)
    await page.getByRole('button', { name: 'Add link' }).click()

    const card = page
      .getByRole('list', { name: 'Inspiration' })
      .getByRole('article')
      .filter({ has: page.locator(`iframe[src$="id=${pinId}"]`) })
    await expect(card).toBeVisible()

    await card.getByRole('button', { name: 'React or add a note' }).click()
    await page.getByRole('button', { name: 'Love it' }).click()
    await page.getByLabel('Your note').fill('The candles, but in white')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(card.getByText('The candles, but in white')).toBeVisible()

    await page.reload()
    await expect(card.getByText(/Love it/)).toBeVisible()

    page.on('dialog', (dialog) => dialog.accept())
    await card.getByRole('button', { name: 'React or add a note' }).click()
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(card).toHaveCount(0)
  })

  test('explains a link that is not a web address', async ({ page }) => {
    await page.getByLabel(/Paste a link/).fill('white flowers')
    await page.getByRole('button', { name: 'Add link' }).click()

    await expect(page.getByText('Paste a full link, starting with https://')).toBeVisible()
  })
})
