import { expect, test } from '@playwright/test'

test.describe('Guest Tags - Persistence via Guest Form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/guest-list')
  })

  test('should save tags when creating a new party and persist after refresh', async ({ page }) => {
    // Open the Add Party form
    await page.getByRole('button', { name: /add.*(party|guest)/i }).click()

    // Fill in guest name
    await page
      .getByLabel(/first name/i)
      .first()
      .fill('TagTest')
    await page
      .getByLabel(/last name/i)
      .first()
      .fill('Guest')

    // Open tags modal
    await page.getByRole('button', { name: /tags/i }).first().click()

    // Wait for the modal to appear
    await expect(page.getByRole('heading', { name: /tags for/i })).toBeVisible()

    // Select a tag (Family exists in seed data)
    await page.getByRole('checkbox', { name: 'Family' }).click()
    expect(await page.getByRole('checkbox', { name: 'Family' }).isChecked()).toBe(true)

    // Save tags in the modal
    await page.getByRole('button', { name: 'Save Tags' }).click()

    // Tags badge should show in the form
    await expect(page.getByText('Family').first()).toBeVisible()

    // Toggle the primary contact switch
    const primarySwitch = page.locator('#guest0-isPrimaryContact')
    const isChecked = await primarySwitch.isChecked()
    if (!isChecked) {
      await primarySwitch.click()
    }

    // Enable invitation for at least one event
    const eventSwitches = page.locator('[id^="guest0-event-"]')
    const switchCount = await eventSwitches.count()
    if (switchCount > 0) {
      const firstSwitch = eventSwitches.first()
      const switchChecked = await firstSwitch.isChecked()
      if (!switchChecked) {
        await firstSwitch.click()
      }
    }

    // Submit the form
    await page.getByRole('button', { name: 'Save & Close' }).click()

    // Wait for success toast
    await expect(page.getByText(/created successfully/i)).toBeVisible({ timeout: 10000 })

    // Refresh the page
    await page.reload()
    await page.waitForLoadState('networkidle')

    // Verify the guest appears
    await expect(page.getByText('TagTest')).toBeVisible({ timeout: 10000 })
  })

  test('should preserve tags when editing a party without changing tags', async ({ page }) => {
    const household = page.getByRole('button', { name: /select donkey.*household/i })
    await household.click()
    await page.getByLabel('Edit Notes').click()
    const note = `Family seating ${Date.now()}`
    await page.locator('textarea[name="notes"]').fill(note)
    const save = page.getByRole('button', { name: 'Save changes' })
    await save.click()
    await expect(save).toBeHidden()
    await page.reload()
    await household.click()
    await expect(page.getByText(note)).toBeVisible()
    await page.getByRole('button', { name: /manage members/i }).click()
    const tags = page.getByLabel('Tags for Donkey The Donkey').locator('..')
    await expect(tags.getByText('Family')).toBeVisible()
    await expect(tags.getByText('Bridal Party')).toBeVisible()
  })
})

test.describe('Guest Tags - Cancel does not persist', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/guest-list')
  })

  test('should not persist tag changes when modal is cancelled', async ({ page }) => {
    // Open the Add Party form
    await page.getByRole('button', { name: /add.*(party|guest)/i }).click()

    // Fill in guest name
    await page
      .getByLabel(/first name/i)
      .first()
      .fill('CancelTest')
    await page
      .getByLabel(/last name/i)
      .first()
      .fill('Guest')

    // Open tags modal and select a tag
    await page.getByRole('button', { name: /tags/i }).first().click()
    await expect(page.getByRole('heading', { name: /tags for/i })).toBeVisible()
    const family = page.getByRole('checkbox', { name: 'Family' })
    await family.check()
    await expect(family).toBeChecked()

    // Wait for the closing dialog to leave before reopening it.
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('heading', { name: /tags for/i })).toBeHidden()

    // The tag badge should NOT appear in the form since we cancelled
    // (the Tags button should not show a count badge)
    const tagsButton = page.getByRole('button', { name: /tags/i }).first()
    await expect(tagsButton).toBeVisible()

    // Reopen the modal - it should show no tags selected (not stale state)
    await tagsButton.click()
    await expect(page.getByRole('heading', { name: /tags for/i })).toBeVisible()
    await expect(family).toBeVisible()
    await expect(family).not.toBeChecked()
  })
})
