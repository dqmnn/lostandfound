import { expect, test } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { sw } from '../src/lib/i18n/sw.ts'
import { faults } from './faults.ts'

// Reads the shared demo and changes nothing in it.
test('can be read in Swahili, and in English again', async ({ page }) => {
  const shows = async (path: string, heading: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: sw.loading }), path).toHaveCount(0)
    expect(await faults(page), path).toEqual({ sideways: false, small: [] })
  }

  await page.goto('/')
  await page.getByRole('button', { name: t.account.visitor }).click()
  await page.getByRole('button', { name: 'Kiswahili' }).click()
  await expect(page.getByRole('heading', { level: 1, name: sw.browse.title })).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'sw')
  await shows('/', sw.browse.title)

  await page.getByRole('button', { name: sw.account.visitor }).click()
  await page.getByRole('dialog').getByRole('link', { name: sw.account.signIn }).click()
  await page.getByRole('button', { name: sw.account.tryAs.staff }).click()
  await expect(page.getByRole('heading', { level: 1, name: sw.browse.title })).toBeVisible()
  await shows('/report', sw.report.choose)
  await shows('/report/found', sw.browse.reportFound)
  await shows('/mine', sw.nav.mine)
  await shows('/desk', 'Library Desk')

  // A half-written form asks first. Whoever stays keeps the words they were writing in.
  await page.goto('/report/lost')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByLabel(sw.report.title).fill('Half a ruler')
  await page.getByRole('button', { name: new RegExp(`^${sw.account.title}`) }).click()
  page.once('dialog', (dialog) => void dialog.dismiss())
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByLabel(sw.report.title)).toHaveValue('Half a ruler')

  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.browse.reportLost })).toBeVisible()
  // The session stayed.
  await expect(page.getByRole('button', { name: /^Your account/ })).toBeVisible()
})
