import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { fits, session, useSession } from './pages.ts'

// Changes are made to new people and new items only. The demo's own are looked at, not changed.
type Headers = { Authorization: string }

const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

const today = () => new Date().toISOString().slice(0, 10)

const newPerson = (request: APIRequestContext, name: string) =>
  session(request, 'register', {
    name,
    email: `${name.toLowerCase().replace(' ', '.')}.${Date.now()}@example.test`,
    password: `made-up ${Date.now()}`,
  })

function api(request: APIRequestContext, headers: Headers) {
  const read = async <T>(answer: Awaited<ReturnType<APIRequestContext['get']>>) => {
    expect(answer.ok(), await answer.text()).toBe(true)
    return (await answer.json()) as T
  }
  return {
    get: async <T>(path: string) => read<T>(await request.get(`/api${path}`, { headers })),
    post: async <T>(path: string, data: unknown = {}) => read<T>(await request.post(`/api${path}`, { headers, data })),
    photo: async () => {
      const png = { headers: { ...headers, 'Content-Type': 'image/png' }, data: pixel }
      return (await read<{ id: string }>(await request.post('/api/photos', png))).id
    },
  }
}

const libraryDesk = async (request: APIRequestContext) => {
  const meta = (await (await request.get('/api/meta')).json()) as { desks: { id: string; name: string }[] }
  return meta.desks.find((desk) => desk.name === 'Library Desk')!.id
}

const claimWith = (marks: string) => ({
  lostReport: {
    title: 'My drawing set',
    campus: 'main',
    location: 'cafeteria',
    date: today(),
    reward: 200,
    details: { marks },
  },
})

/** Presses a button from the keyboard, then the answer that is not in focus. */
async function confirmByKeyboard(page: Page, confirm: string, keep: string) {
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: keep })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: confirm })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
}

test('staff take an item from check-in through approval to hand-over', async ({ page, request }) => {
  const staff = await session(request, 'demo', { role: 'staff' })
  const finder = api(request, await newPerson(request, 'Desk Finder'))
  const owner = api(request, await newPerson(request, 'Desk Owner'))
  const { ref } = await finder.post<{ ref: string }>('/items/found', {
    title: 'Brass protractor set',
    category: 'stationery',
    location: 'cafeteria',
    desk: await libraryDesk(request),
    date: today(),
  })
  await useSession(page, staff)

  await page.goto('/desk?view=incoming')
  await page.getByRole('link', { name: `${t.desk.actions.checkIn} ${ref}` }).click()
  await page.getByLabel(t.desk.intake.marks).fill('A bent hinge')
  await page.locator('input[type=file]').setInputFiles({ name: 'it.png', mimeType: 'image/png', buffer: pixel })
  await expect(page.getByRole('img', { name: t.photo.preview })).toBeVisible()
  await page.getByRole('button', { name: t.desk.intake.send }).click()
  await expect(page.getByRole('status').filter({ hasText: t.desk.intake.done })).toContainText(ref)

  const claim = await owner.post<{ id: string }>(`/items/${ref}/claims`, claimWith('The hinge is bent'))

  await page.goto('/desk?view=claims')
  await page.getByRole('link', { name: `${t.desk.actions.review} ${ref}` }).click()
  await expect(page.getByText('The hinge is bent')).toBeVisible()
  await expect(page.getByText('A bent hinge')).toBeVisible()
  await page.getByRole('button', { name: t.desk.claim.approve, exact: true }).press('Enter')
  await confirmByKeyboard(page, t.desk.claim.approve, t.desk.claim.keep)
  await expect(page.getByRole('status').filter({ hasText: t.desk.claim.approved('Desk Owner') })).toBeFocused()

  await owner.post(`/claims/${claim.id}/pay`)
  const { code } = await owner.get<{ code: string }>(`/claims/${claim.id}/pickup`)
  await page.reload()
  const box = page.getByLabel(t.desk.pickup.code)
  await box.fill(`${code.slice(0, 3)} ${code.slice(3)}`)
  await box.press('Enter')
  await confirmByKeyboard(page, t.desk.pickup.confirm, t.desk.pickup.keep)
  await expect(page.getByText(t.desk.pickup.done(ref))).toBeVisible()
})

test('a walk-in is logged at the desk, and an admin settles a dispute about it', async ({ page, browser, request }) => {
  const staffHeaders = await session(request, 'demo', { role: 'staff' })
  const staff = api(request, staffHeaders)
  const owner = api(request, await newPerson(request, 'Dispute Owner'))

  const counter = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage()
  await useSession(counter, staffHeaders)
  await counter.goto('/desk')
  await counter.getByRole('link', { name: t.desk.walkIn }).click()
  await counter.getByLabel(t.browse.category).selectOption('stationery')
  await counter.getByLabel(t.desk.intake.title).fill('Set of French curves')
  await counter.getByLabel(t.desk.intake.where).selectOption('cafeteria')
  await counter.getByLabel(t.desk.intake.marks).fill('One is cracked')
  await counter.locator('input[type=file]').setInputFiles({ name: 'it.png', mimeType: 'image/png', buffer: pixel })
  await expect(counter.getByRole('img', { name: t.photo.preview })).toBeVisible()
  await counter.getByRole('button', { name: t.desk.intake.walkInSend }).click()
  await expect(counter.getByRole('status').filter({ hasText: t.desk.intake.done })).toBeVisible()
  await expect(counter.getByRole('link', { name: t.desk.intake.another })).toBeVisible()
  const ref = new URL(counter.url()).pathname.split('/')[3]!
  await counter.context().close()

  const claim = await owner.post<{ id: string }>(`/items/${ref}/claims`, claimWith('One is cracked'))
  await staff.post(`/desk/claims/${claim.id}/approve`)
  await owner.post(`/claims/${claim.id}/pay`)
  await owner.post(`/claims/${claim.id}/dispute`, { reason: 'Two are missing' })
  await useSession(page, await session(request, 'demo', { role: 'admin' }))

  await page.goto('/desk')
  await page.getByRole('link', { name: t.desk.admin }).click()
  await page.getByRole('link', { name: t.admin.pages.disputes, exact: true }).click()
  const row = page.getByRole('listitem').filter({ hasText: ref })
  await expect(row).toContainText('Two are missing')
  await row.getByRole('button', { name: t.admin.disputes.dismiss }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(t.admin.disputes.note).fill('The desk has both')
  await dialog.getByRole('button', { name: t.admin.disputes.dismiss }).click()

  await expect(page.getByRole('status').filter({ hasText: t.admin.disputes.dismissed(ref) })).toBeVisible()
  await expect(row).toHaveCount(0)
})

test('a student cannot open desk or admin pages', async ({ page, request }) => {
  await useSession(page, await session(request, 'demo', { role: 'user' }))

  for (const [path, title] of [
    ['/desk', t.desk.staffOnly],
    ['/desk/items/LF-0001', t.desk.staffOnly],
    ['/desk/walk-in', t.desk.staffOnly],
    ['/admin', t.desk.adminOnly],
    ['/admin/users', t.desk.adminOnly],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title }), path).toBeVisible()
  }
  await expect(page.getByRole('link', { name: t.nav.desk })).toHaveCount(0)
})

test('desk and admin pages fit every width', async ({ page, browser, request }) => {
  const staff = await session(request, 'demo', { role: 'staff' })
  const queue = async (view: string) =>
    (await api(request, staff).get<{ items: { ref: string; title: string }[] }>(`/desk/queue?view=${view}`)).items
  // One of each kind from the demo's own items: an ID card with a claim, a disputed one and an old one.
  const [claims, pickup, disposal] = await Promise.all(['claims', 'pickup', 'disposal'].map(queue))
  const refOf = (rows: { ref: string; title: string }[], title: string) =>
    rows.find((row) => row.title === title)!.ref

  await useSession(page, staff)
  await fits(page, [
    '/desk',
    '/desk?view=pickup',
    '/desk/walk-in',
    `/desk/items/${refOf(claims!, 'Student ID card')}`,
    `/desk/items/${refOf(pickup!, 'White wireless earbuds')}`,
    `/desk/items/${refOf(pickup!, 'Black folding umbrella')}`,
    `/desk/items/${refOf(disposal!, 'Green knitted sweater')}`,
  ])

  const admin = await (await browser.newContext()).newPage()
  await useSession(admin, await session(request, 'demo', { role: 'admin' }))
  await fits(admin, [
    '/desk?view=disposal',
    '/admin',
    '/admin/ledger',
    '/admin/disputes',
    '/admin/users',
    '/admin/desks',
    '/admin/desks/new',
    '/admin/audit',
  ])
  await admin.context().close()
})
