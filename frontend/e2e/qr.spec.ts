import { expect, test, type Locator, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { webUrl } from './ports.ts'
import { api, fits, libraryDesk, newPerson, session, today, useSession } from './pages.ts'

/** What a camera would read from the code as it is drawn. */
async function decode(page: Page, code: Locator) {
  const picture = (await code.screenshot()).toString('base64')
  await page.addScriptTag({ path: 'node_modules/jsqr/dist/jsQR.js' })
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const { data, width, height } = context.getImageData(0, 0, image.width, image.height)
    const { jsQR } = window as unknown as { jsQR: (...args: unknown[]) => { data: string } | null }
    return jsQR(data, width, height)?.data
  }, picture)
}

/** Every address asked for, with what was sent along, so that a secret can be looked for. */
function record(page: Page) {
  const sent: string[] = []
  page.on('request', (request) => {
    const body = request.url().endsWith('/api/desk/pickup') ? '' : (request.postData() ?? '')
    sent.push(`${request.url()} ${JSON.stringify(request.headers())} ${body}`)
  })
  return sent
}

/** What the page keeps or shows where others could read it. */
const kept = (page: Page) =>
  page.evaluate(() =>
    [location.href, document.title, JSON.stringify(history.state), JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join(),
  )

test('a tag and a pickup code are scanned, and the code stays out of every address', async ({ browser, request }) => {
  const staff = await session(request, 'demo', { role: 'staff' })
  const desk = api(request, staff)
  const owner = await newPerson(request, 'Scan Owner')
  const asOwner = api(request, owner)
  const { ref } = await desk.post<{ ref: string }>('/desk/walk-ins', {
    title: 'Folding slide rule',
    category: 'stationery',
    location: 'cafeteria',
    desk: await libraryDesk(request),
    date: today(),
    privateMarks: 'Initials under the slider',
    photoId: await desk.photo(),
  })
  const claim = await asOwner.post<{ id: string }>(`/items/${ref}/claims`, {
    lostReport: {
      title: 'My slide rule',
      campus: 'main',
      location: 'cafeteria',
      date: today(),
      reward: 200,
      details: { marks: 'Initials' },
    },
  })
  await desk.post(`/desk/claims/${claim.id}/approve`)
  await asOwner.post(`/claims/${claim.id}/pay`)
  const { code } = await asOwner.get<{ code: string }>(`/claims/${claim.id}/pickup`)

  const open = async (who?: Record<string, string>) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } })
    const page = await context.newPage()
    if (who) await useSession(page, who as { Authorization: string })
    return page
  }

  // The owner's page.
  const mine = await open(owner)
  await fits(mine, [`/claims/${claim.id}`])
  await mine.setViewportSize({ width: 360, height: 800 })
  const pickupCode = mine.getByRole('img', { name: t.pickup.qr(ref) })
  const scanned = `${webUrl}/desk/items/${ref}#code=${code}`
  expect(await decode(mine, pickupCode)).toBe(scanned)

  // The tag, on screen and on paper.
  const printing = await open(staff)
  await fits(printing, [`/desk/items/${ref}/tag`])
  const tag = printing.getByRole('article')
  await expect(tag).not.toContainText('Initials')
  expect(await decode(printing, tag.getByRole('img'))).toBe(`${webUrl}/items/${ref}`)
  await printing.emulateMedia({ media: 'print' })
  await expect(tag).toBeVisible()
  await expect(printing.getByRole('button')).toHaveCount(0)
  await expect(printing.getByRole('navigation')).toHaveCount(0)
  await expect(printing.getByRole('heading')).toHaveCount(0)
  const paper = (await printing.pdf({ format: 'A4' })).toString('latin1')
  expect(paper.match(/\/Type\s*\/Page\b/g)).toHaveLength(1)

  // Signed out: the code is let go, and asked for again after signing in.
  const later = await open()
  const fromLater = record(later)
  await later.goto(scanned)
  await expect(later.getByRole('status').filter({ hasText: t.account.scanAgain })).toBeVisible()
  expect(new URL(later.url()).search).toBe(`?next=${encodeURIComponent(`/desk/items/${ref}`)}`)
  expect(await kept(later)).not.toContain(code)
  await later.getByRole('button', { name: t.account.tryAs.staff }).click()
  const box = later.getByLabel(t.desk.pickup.code)
  await expect(box).toHaveValue('')
  // The second scan changes only what follows `#`, so the page is not loaded again.
  await later.goto(scanned)
  await expect(box).toHaveValue(code)
  await expect(later).toHaveURL(`${webUrl}/desk/items/${ref}`)

  // A student is refused, as anywhere else at the desk.
  const student = await open(await session(request, 'demo', { role: 'user' }))
  const fromStudent = record(student)
  await student.goto(scanned)
  await expect(student.getByRole('heading', { level: 1, name: t.desk.staffOnly })).toBeVisible()
  await expect(student).toHaveURL(`${webUrl}/desk/items/${ref}`)

  // Signed in as staff: the box is filled, and nothing is sent until they confirm.
  const counter = await open(staff)
  const fromCounter = record(counter)
  await counter.goto(scanned)
  await expect(counter.getByLabel(t.desk.pickup.code)).toHaveValue(code)
  await expect(counter).toHaveURL(`${webUrl}/desk/items/${ref}`)
  await expect(counter.getByText(t.desk.pickup.look('Scan Owner'))).toBeVisible()
  expect(fromCounter.filter((line) => line.includes('/api/desk/pickup'))).toEqual([])
  for (const page of [later, student, counter]) expect(await kept(page)).not.toContain(code)

  await counter.getByRole('button', { name: t.desk.pickup.send }).click()
  await counter.getByRole('dialog').getByRole('button', { name: t.desk.pickup.confirm }).click()
  await expect(counter.getByText(t.desk.pickup.done(ref))).toBeVisible()

  // A scan of a code for an item that is no longer waiting does nothing.
  await counter.goto(scanned)
  await expect(counter.getByRole('heading', { level: 1 })).toContainText(ref)
  await expect(counter).toHaveURL(`${webUrl}/desk/items/${ref}`)
  await expect(counter.getByLabel(t.desk.pickup.code)).toHaveCount(0)

  for (const sent of [fromLater, fromStudent, fromCounter]) {
    expect(sent.length).toBeGreaterThan(0)
    expect(sent.filter((line) => line.includes(code) || line.includes('code='))).toEqual([])
  }
  for (const page of [mine, printing, later, student, counter]) await page.context().close()
})
