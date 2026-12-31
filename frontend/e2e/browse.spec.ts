import { expect, test, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'

// The demo's own data. Nothing here changes it.
const tag = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(title) })

test('search, filter, open an item and come back to the same list', async ({ page }) => {
  await page.goto('/')
  await expect(tag(page, 'Blue steel water bottle')).toBeVisible()

  await page.getByRole('searchbox').fill('bag')
  await expect(tag(page, 'Blue steel water bottle')).toBeHidden()
  await expect(tag(page, 'Brown sports bag')).toBeVisible()

  await page.getByRole('button', { name: t.browse.filters }).click()
  await page.getByLabel(t.browse.category).selectOption('other')
  await page.getByRole('button', { name: t.browse.apply }).click()
  await expect(page).toHaveURL(/campus=main&q=bag&category=other/)

  await tag(page, 'Brown sports bag').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Brown sports bag' })).toBeVisible()
  await expect(page.getByRole('link', { name: t.item.claim })).toBeInViewport()
  await page.getByRole('button', { name: t.back }).click()

  await expect(page).toHaveURL(/q=bag&category=other/)
  await expect(page.getByRole('searchbox')).toHaveValue('bag')
  await expect(tag(page, 'Brown sports bag')).toBeVisible()

  // Back keeps the place in a long list too.
  await page.goto('/')
  await expect(tag(page, 'Blue steel water bottle')).toBeVisible()
  await page.mouse.wheel(0, 4000)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200)
  const before = await page.evaluate(() => scrollY)
  // The last tag, which only a scrolled page shows.
  await page.getByRole('listitem').last().getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.goBack()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before)
})

test('works from the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect(tag(page, 'Blue steel water bottle')).toBeVisible()

  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: t.skipToContent })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  const filters = page.getByRole('button', { name: t.browse.filters })
  await filters.focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('dialog', { name: t.browse.filters })
  // The page behind cannot be reached.
  for (let presses = 0; presses < 12; presses++) {
    await page.keyboard.press('Tab')
    // The focus may leave for the browser's own bar (the body), but never reaches the page.
    const outside = await page.evaluate(() => {
      const at = document.activeElement
      return at === document.body || at?.closest('dialog') ? null : at?.outerHTML.slice(0, 80)
    })
    expect(outside).toBeFalsy()
  }
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(filters).toBeFocused()
})

/** What sticks out to the side, and what is too small to press. */
const faults = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    const named = (el: Element) => `${el.tagName} ${el.textContent?.trim().slice(0, 30)}`
    const small = [...document.querySelectorAll('a[href], button, input:not([type=checkbox]), select')]
      .filter((el) => {
        const box = el.getBoundingClientRect()
        // The skip link is off the screen until it has the focus.
        return box.width > 1 && (box.width < 43.5 || box.height < 43.5)
      })
      .map(named)
    return { sideways: root.scrollWidth > root.clientWidth, small }
  })

test('no page scrolls sideways, and everything can be pressed', async ({ page }) => {
  await page.goto('/')
  await tag(page, 'Blue steel water bottle').click()
  const item = new URL(page.url()).pathname

  const pages = ['/', '/?type=lost', item, '/items/LF-9999', '/nowhere']
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const path of pages) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('status').filter({ hasText: t.loading })).toBeHidden()
      expect(await faults(page), `${path} at ${width}`).toEqual({ sideways: false, small: [] })
    }
  }

  // Text twice the size, on the narrowest phone.
  await page.setViewportSize({ width: 360, height: 800 })
  for (const path of pages) {
    await page.goto(path)
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect((await faults(page)).sideways, `${path} with large text`).toBe(false)
  }
})
