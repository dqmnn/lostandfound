import { expect, test } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'

test('the frame loads', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: t.notFound.title })).toBeVisible()
})
