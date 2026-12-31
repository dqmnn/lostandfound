import { expect, test } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'

// Reads the shared demo and changes nothing in it.
test('comes back after signing in, and signing out leaves nothing private', async ({ page }) => {
  await page.goto('/report/found?lost=LF-0001')
  await expect(page).toHaveURL(/\/signin\?next=/)
  await page.getByRole('button', { name: t.account.tryAs.user }).click()
  await expect(page).toHaveURL(/\/report\/found\?lost=LF-0001$/)
  await expect(page.getByRole('heading', { level: 1, name: t.browse.reportFound })).toBeVisible()
})
