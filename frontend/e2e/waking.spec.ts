import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { sw } from '../src/lib/i18n/sw.ts'
import { faults } from './faults.ts'

// The API is held back as its host does while it starts. The minutes pass on a made-up clock.

/** Holds every request until the returned function is called. */
async function hold(page: Page) {
  let release!: () => void
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/**', async (route) => {
    await released
    // The page may have given up on it meanwhile.
    await route.continue().catch(() => undefined)
  })
  return release
}

const says = (page: Page, title: string) => page.getByRole('status').filter({ hasText: title })

test('says that the demo is waking up, and goes when it answers', async ({ page }) => {
  await page.clock.install()
  const release = await hold(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.clock.runFor(3_000)
  await expect(says(page, t.waking.starting.title)).toHaveCount(0)

  await page.clock.runFor(2_000)
  await expect(says(page, t.waking.starting.title)).toBeVisible()
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await faults(page), `at ${width}`).toEqual({ sideways: false, small: [] })
  }
  await page.clock.runFor(60_000)
  await expect(says(page, t.waking.slow.title)).toBeVisible()
  await page.clock.runFor(60_000)
  await expect(says(page, t.waking.silent.title)).toBeVisible()
  await page.clock.resume()
  const { violations } = await new AxeBuilder({ page }).include('main').analyze()
  expect(violations.map(({ id }) => id)).toEqual([])

  // Trying again starts the wait over, and what then comes is shown.
  await page.getByRole('button', { name: t.retry }).click()
  await expect(says(page, t.waking.silent.title)).toHaveCount(0)
  release()
  await expect(page.getByRole('link', { name: 'Blue steel water bottle' })).toBeVisible()
  await expect(says(page, t.waking.starting.title)).toHaveCount(0)
})

test('says so on pages without a heading of their own yet, and in Swahili', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('language', 'sw')
    localStorage.setItem('token', 'not checked yet')
  })
  await page.clock.install()
  await hold(page)
  for (const path of ['/items/LF-0008', '/signin', '/mine', '/desk', '/admin']) {
    await page.goto(path)
    await expect(page.locator('main [role=status], main form').first(), path).toBeVisible()
    await page.clock.runFor(5_000)
    await expect(says(page, sw.waking.starting.title), path).toHaveCount(1)
    expect(await faults(page), path).toEqual({ sideways: false, small: [] })
  }
})
