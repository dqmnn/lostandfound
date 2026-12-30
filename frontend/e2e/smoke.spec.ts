import { expect, test } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'

test('the placeholder page loads and reaches the API', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: t.appName })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(t.health.up)
})
