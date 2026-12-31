import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { faults } from './faults.ts'

// The demo student's pages are only looked at. The long texts belong to someone new, whose found
// item is never handed in, so it is not listed.
const long = 'Unbrokenwordthatgoesonandonandonwithoutanyspaceatall'

async function session(request: APIRequestContext, path: string, data: unknown) {
  const answer = await request.post(`/api/auth/${path}`, { data })
  const { token } = (await answer.json()) as { token: string }
  return { Authorization: `Bearer ${token}` }
}

const useSession = (page: Page, { Authorization }: { Authorization: string }) =>
  page.addInitScript((token) => localStorage.setItem('token', token), Authorization.split(' ')[1])

/** Each page is loaded once and then given each width, as when a window is resized. */
async function fits(page: Page, paths: string[], widths = [360, 390, 768, 1280]) {
  for (const path of paths) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: t.loading }), path).toHaveCount(0)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      expect(await faults(page), `${path} at ${width}`).toEqual({ sideways: false, small: [] })
    }
  }
}

test("a student's pages fit every width", async ({ page, request }) => {
  const headers = await session(request, 'demo', { role: 'user' })
  const read = async <T>(path: string) => (await (await request.get(`/api${path}`, { headers })).json()) as T
  const claims = await read<{ items: { id: string }[] }>('/me/claims')
  const feed = await read<{ items: { ref: string; title: string }[] }>('/items?type=found')
  const unclaimed = feed.items.find((item) => item.title === 'Blue steel water bottle')!
  await useSession(page, headers)

  await fits(page, [
    '/report',
    '/report/found',
    '/report/lost',
    '/mine',
    '/mine/notifications',
    `/items/${unclaimed.ref}/claim`,
    ...claims.items.map((claim) => `/claims/${claim.id}`),
  ])
})

test('long words and large text do not push anything sideways', async ({ page, request }) => {
  const headers = await session(request, 'register', {
    name: long,
    email: `${long.toLowerCase()}.${Date.now()}@example.test`,
    password: `made-up ${Date.now()}`,
  })
  const report = async (path: string, data: object) => {
    const answer = await request.post(`/api/items/${path}`, { headers, data })
    expect(answer.ok(), await answer.text()).toBe(true)
    return ((await answer.json()) as { ref: string }).ref
  }
  const meta = (await (await request.get('/api/meta')).json()) as { desks: { id: string; name: string }[] }
  const date = new Date().toISOString().slice(0, 10)
  const common = { title: long, category: 'other', location: 'cafeteria', date }
  const desk = meta.desks.find((each) => each.name === 'Library Desk')!.id
  const found = await report('found', { ...common, desk, description: long })
  const lost = await report('lost', { ...common, campus: 'main', reward: 50, details: { marks: long } })
  await useSession(page, headers)

  const paths = [`/items/${found}`, `/items/${found}/slip`, `/items/${lost}`, `/items/${lost}/edit`, '/mine']
  await fits(page, paths, [360, 1280])

  await page.setViewportSize({ width: 360, height: 800 })
  for (const path of [...paths, '/report/found', '/mine/notifications']) {
    await page.goto(path)
    await page.addStyleTag({ content: 'html { font-size: 200% }' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect((await faults(page)).sideways, `${path} with large text`).toBe(false)
  }
})

test('a report can be written and withdrawn from the keyboard', async ({ page, request }) => {
  await useSession(page, await session(request, 'demo', { role: 'user' }))
  await page.goto('/report/found')
  const title = page.getByLabel(t.report.title)

  // Sending too early moves to the first box that needs something.
  await title.press('Enter')
  await expect(page.getByLabel(t.browse.category)).toBeFocused()
  await page.keyboard.type(t.categories.stationery)
  await page.keyboard.press('Tab')
  await expect(title).toBeFocused()
  await page.keyboard.type('Half a ruler')

  // Leaving asks first, with the safe answer in focus.
  const back = page.getByRole('button', { name: t.back })
  await back.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: t.report.leaveTitle })
  await expect(dialog.getByRole('button', { name: t.report.stay })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(back).toBeFocused()
  await expect(title).toHaveValue('Half a ruler')
})
