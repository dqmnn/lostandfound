import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'

// Everything here is new: two people who register for the test and an item of their own, so the
// demo's data stays as the other tests expect it. Staff steps go through the API.

/** A one-pixel PNG, as the desk's photo. */
const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

async function staffApi(request: APIRequestContext) {
  const signedIn = await request.post('/api/auth/demo', { data: { role: 'staff' } })
  const { token } = (await signedIn.json()) as { token: string }
  const headers = { Authorization: `Bearer ${token}` }
  return async <T>(path: string, data: unknown, contentType = 'application/json') => {
    const answer = await request.post(`/api${path}`, { headers: { ...headers, 'Content-Type': contentType }, data })
    expect(answer.ok(), `${path}: ${await answer.text()}`).toBe(true)
    return (await answer.json()) as T
  }
}

async function register(page: Page, name: string) {
  await page.getByRole('link', { name: t.account.create }).click()
  await page.getByLabel(t.account.name).fill(name)
  await page.getByLabel(t.account.email).fill(`${name.toLowerCase().replace(' ', '.')}.${Date.now()}@example.test`)
  await page.getByLabel(t.account.password, { exact: true }).fill(`made-up ${Date.now()}`)
  await page.getByRole('button', { name: t.account.create }).click()
}

test('from a found report to the pickup code and back to the owner', async ({ page, browser, request }) => {
  const staff = await staffApi(request)

  // A finder reports, with a photo, and is given a desk slip.
  await page.goto('/report/found')
  await register(page, 'Test Finder')
  await expect(page).toHaveURL(/\/report\/found$/)
  await page.getByLabel(t.browse.category).selectOption('stationery')
  await page.getByLabel(t.report.title).fill('Wooden drawing compass')
  await page.getByLabel(t.report.desk).selectOption({ label: 'Library Desk, Main campus' })
  await page.getByLabel(t.report.foundWhere).selectOption('cafeteria')
  await page.locator('input[type=file]').setInputFiles({ name: 'it.png', mimeType: 'image/png', buffer: pixel })
  await expect(page.getByRole('img', { name: t.photo.preview })).toBeVisible()
  // A photo that cannot be stored is said by its box, and nothing typed is lost.
  await page.route('**/api/photos', (route) =>
    route.fulfill({ status: 507, json: { error: { code: 'STORAGE_FULL', fields: {} } } }),
  )
  await page.getByRole('button', { name: t.report.send }).click()
  await expect(page.getByRole('alert')).toHaveText(t.errors.STORAGE_FULL)
  await expect(page.getByLabel(t.report.title)).toHaveValue('Wooden drawing compass')
  await page.unroute('**/api/photos')
  await page.getByRole('button', { name: t.report.send }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.slip.title })).toBeVisible()
  const ref = new URL(page.url()).pathname.split('/')[2]!

  const photo = await staff<{ id: string }>('/photos', pixel, 'image/png')
  await staff(`/desk/items/${ref}/check-in`, { privateMarks: 'A nick on one leg', photoId: photo.id })

  // Another person claims it, writing the lost report in place.
  const owner = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage()
  await owner.goto(`/items/${ref}`)
  await owner.getByRole('link', { name: t.item.claim }).click()
  await register(owner, 'Test Owner')
  await owner.getByLabel(t.report.lostWhere).selectOption('cafeteria')
  await owner.getByLabel(t.report.lostWhen).fill(await owner.getByLabel(t.report.lostWhen).getAttribute('max') ?? '')
  await owner.getByLabel(t.report.reward).fill('200')
  await owner.getByLabel(t.report.marks).fill('A nick on one leg')
  await owner.getByRole('button', { name: t.claim.send }).click()
  await expect(owner).toHaveURL(/\/claims\/[a-f\d]+$/)
  const claimId = new URL(owner.url()).pathname.split('/')[2]!

  await staff(`/desk/claims/${claimId}/approve`, {})
  await owner.reload()
  await owner.getByRole('button', { name: t.pickup.pay.action('KES 200') }).click()
  await expect(owner.getByRole('heading', { level: 1, name: t.pickup.title })).toBeVisible()
  const said = await owner.getByText(t.pickup.codeIs(''), { exact: false }).textContent()
  const code = said!.replace(/\D/g, '')
  expect(code).toHaveLength(6)
  expect(owner.url()).not.toContain(code)

  await staff('/desk/pickup', { ref, code })
  await owner.reload()
  await expect(owner.getByText(t.claim.state.collected)).toBeVisible()
  await expect(owner.getByText(code.slice(0, 3))).toBeHidden()

  // The finder is told, and signing out leaves nothing of theirs behind.
  await page.goto('/mine')
  await expect(page.getByText(t.mine.earned('KES 160'))).toBeVisible()
  await page.getByRole('button', { name: /^Your account/ }).click()
  await page.getByRole('button', { name: t.account.signOut }).click()
  await expect(page).toHaveURL(/\/(\?campus=main)?$/)
  await page.goBack()
  await expect(page.getByText(t.mine.earned('KES 160'))).toBeHidden()
  await page.goto('/mine')
  await expect(page).toHaveURL(/\/signin\?next=%2Fmine$/)
  await owner.context().close()
})
