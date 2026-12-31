import { expect, test } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { api, fits, libraryDesk, newPerson, session, today, useSession } from './pages.ts'

// Changes are made to new people and new items only. The demo's own are looked at, not changed.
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

test('an admin settles a dispute', async ({ page, request }) => {
  const staff = api(request, await session(request, 'demo', { role: 'staff' }))
  const owner = api(request, await newPerson(request, 'Dispute Owner'))
  const { ref } = await staff.post<{ ref: string }>('/desk/walk-ins', {
    title: 'Set of French curves',
    category: 'stationery',
    location: 'cafeteria',
    desk: await libraryDesk(request),
    date: today(),
    privateMarks: 'One is cracked',
    photoId: await staff.photo(),
  })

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
