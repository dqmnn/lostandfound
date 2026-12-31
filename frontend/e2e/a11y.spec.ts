import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser } from '@playwright/test'
import { api, session, useSession } from './pages.ts'

// An automatic check of one page of each kind, and of a few in Swahili, on the demo's own data,
// which is only looked at. It finds what a rule can find; it is not a test with a screen reader.

/**
 * Left out: `target-size` counts a control that is scrolled under the bottom bar as too small (the
 * other tests ask for 44px), and `label-content-name-mismatch` is experimental, and minds that a
 * tag in a list is named after its reference and title, not its place and date too.
 */
const leftOut = ['target-size', 'label-content-name-mismatch']

interface Visit {
  who?: { Authorization: string }
  width?: number
  language?: 'sw'
}

async function check(browser: Browser, paths: string[], { who, width = 360, language }: Visit = {}) {
  const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage()
  if (language) await page.addInitScript((chosen) => localStorage.setItem('language', chosen), language)
  if (who) await useSession(page, who)
  for (const path of paths) {
    await page.goto(path)
    await expect(page.locator('h1'), path).toHaveCount(1)
    await expect(page.locator('main .animate-pulse'), path).toHaveCount(0)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .disableRules(leftOut)
      .analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`), path).toEqual([])
  }
  await page.context().close()
}

test('pages for everyone and for a student pass the automatic check', async ({ browser, request }) => {
  test.setTimeout(90_000)
  const student = await session(request, 'demo', { role: 'user' })
  const read = api(request, student)
  const [found] = (await read.get<{ items: { ref: string }[] }>('/items?type=found')).items
  const claims = (await read.get<{ items: { id: string }[] }>('/me/claims')).items

  await check(browser, ['/', `/items/${found!.ref}`, '/signin', '/register'])
  const mine = ['/report/found', '/report/lost', '/mine', ...claims.map(({ id }) => `/claims/${id}`)]
  await check(browser, mine, { who: student })
  await check(browser, ['/', '/signin'], { language: 'sw' })
})

test('desk and admin pages pass the automatic check', async ({ browser, request }) => {
  test.setTimeout(90_000)
  const staff = await session(request, 'demo', { role: 'staff' })
  const rows = async (view: string) =>
    (await api(request, staff).get<{ items: { ref: string; title: string }[] }>(`/desk/queue?view=${view}`)).items
  const refOf = async (view: string, title: string) => (await rows(view)).find((row) => row.title === title)!.ref
  const compared = `/desk/items/${await refOf('claims', 'Black HP laptop charger')}`
  const collected = `/desk/items/${await refOf('pickup', 'Chemistry notes folder')}`

  await check(browser, ['/desk', compared, collected, '/desk/walk-in'], { who: staff })
  // The list stands beside the open item on a wide screen.
  await check(browser, [compared], { who: staff, width: 1280, language: 'sw' })
  const admin = await session(request, 'demo', { role: 'admin' })
  await check(browser, ['/admin', '/admin/ledger', '/admin/users'], { who: admin })
})
