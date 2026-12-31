import { expect, test, type Browser, type Page } from '@playwright/test'
import { t } from '../src/lib/i18n/index.ts'
import { pixel, today } from './pages.ts'

// The whole flow as three people see it, through the screens. The finder and the owner register
// for the test and the items are their own, so the demo's data stays as the other tests expect.

async function phone(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } })
  return context.newPage()
}

async function register(page: Page, name: string) {
  await page.getByRole('link', { name: t.account.create }).click()
  await page.getByLabel(t.account.name).fill(name)
  await page.getByLabel(t.account.email).fill(`${name.toLowerCase().replace(' ', '.')}.${Date.now()}@example.test`)
  await page.getByLabel(t.account.password, { exact: true }).fill(`made-up ${Date.now()}`)
  await page.getByRole('button', { name: t.account.create }).click()
}

async function addPhoto(page: Page) {
  await page.locator('input[type=file]').setInputFiles({ name: 'it.png', mimeType: 'image/png', buffer: pixel })
  await expect(page.getByRole('img', { name: t.photo.preview })).toBeVisible()
}

async function fillFound(page: Page, title: string, category: string) {
  await page.getByLabel(t.browse.category).selectOption(category)
  await page.getByLabel(t.report.title).fill(title)
  await page.getByLabel(t.report.desk).selectOption({ label: 'Library Desk, Main campus' })
  await page.getByLabel(t.report.foundWhere).selectOption('cafeteria')
}

async function fillLost(page: Page, reward: string, marks: string) {
  await page.getByLabel(t.report.lostWhere).selectOption('cafeteria')
  await page.getByLabel(t.report.lostWhen).fill(today())
  await page.getByLabel(t.report.reward).fill(reward)
  await page.getByLabel(t.report.marks).fill(marks)
}

/** The desk slip's reference. */
async function sendFound(page: Page) {
  await page.getByRole('button', { name: t.report.send }).click()
  await expect(page.getByRole('heading', { level: 1, name: t.slip.title })).toBeVisible()
  return new URL(page.url()).pathname.split('/')[2]!
}

async function checkIn(desk: Page, ref: string, marks: string) {
  await desk.goto('/desk?view=incoming')
  await desk.getByRole('link', { name: `${t.desk.actions.checkIn} ${ref}` }).click()
  await desk.getByLabel(t.desk.intake.marks).fill(marks)
  await addPhoto(desk)
  await desk.getByRole('button', { name: t.desk.intake.send }).click()
  const done = desk.getByRole('status').filter({ hasText: t.desk.intake.done })
  await expect(done).toContainText(ref)
  // The form that had the focus has gone.
  await expect(done).toBeFocused()
}

async function review(desk: Page, ref: string) {
  await desk.goto('/desk?view=claims')
  await desk.getByRole('link', { name: `${t.desk.actions.review} ${ref}` }).click()
  await expect(desk.getByRole('heading', { level: 1 })).toContainText(ref)
}

/** Presses a button from the keyboard, then the answer that is not in focus. */
async function confirmByKeyboard(page: Page, confirm: string, keep: string) {
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: keep })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: confirm })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
}

async function approve(desk: Page, name: string, amount: string) {
  await desk.getByRole('button', { name: t.desk.claim.approve, exact: true }).press('Enter')
  await expect(desk.getByRole('dialog')).toContainText(t.desk.claim.approveText(amount, 48))
  await confirmByKeyboard(desk, t.desk.claim.approve, t.desk.claim.keep)
  await expect(desk.getByRole('status').filter({ hasText: t.desk.claim.approved(name) })).toBeFocused()
}

/** The six digits the owner is shown, which are never in the address. */
async function readCode(owner: Page) {
  await expect(owner.getByRole('heading', { level: 1, name: t.pickup.title })).toBeVisible()
  const said = await owner.getByText(t.pickup.codeIs(''), { exact: false }).textContent()
  const code = said!.replace(/\D/g, '')
  expect(code).toHaveLength(6)
  expect(owner.url()).not.toContain(code)
  return code
}

async function handOver(desk: Page, ref: string, code: string, held: string) {
  await desk.goto(`/desk/items/${ref}`)
  await expect(desk.getByText(held)).toBeVisible()
  const box = desk.getByLabel(t.desk.pickup.code)
  await box.fill(`${code.slice(0, 3)} ${code.slice(3)}`)
  await box.press('Enter')
  await confirmByKeyboard(desk, t.desk.pickup.confirm, t.desk.pickup.keep)
  await expect(desk.getByText(t.desk.pickup.done(ref))).toBeVisible()
}

/** The finder's "My items" row for one report. */
async function finderRow(finder: Page, ref: string) {
  await finder.goto('/mine')
  return finder.getByRole('listitem').filter({ hasText: ref })
}

test('a finder, an owner and the desk, from a found report to the reward', async ({ browser }) => {
  test.setTimeout(120_000)
  const [finder, owner, desk] = await Promise.all([phone(browser), phone(browser), phone(browser)])
  await desk.goto('/signin')
  await desk.getByRole('button', { name: t.account.tryAs.staff }).click()
  await expect(desk.getByRole('heading', { level: 1, name: t.browse.title })).toBeVisible()

  // A finder reports, with a photo, and is given a desk slip.
  await finder.goto('/report/found')
  await register(finder, 'Flow Finder')
  await expect(finder).toHaveURL(/\/report\/found$/)
  await fillFound(finder, 'Wooden drawing compass', 'stationery')
  await addPhoto(finder)
  // A photo that cannot be stored is said by its box, and nothing typed is lost.
  await finder.route('**/api/photos', (route) =>
    route.fulfill({ status: 507, json: { error: { code: 'STORAGE_FULL', fields: {} } } }),
  )
  await finder.getByRole('button', { name: t.report.send }).click()
  await expect(finder.getByRole('alert')).toHaveText(t.errors.STORAGE_FULL)
  await expect(finder.getByLabel(t.report.title)).toHaveValue('Wooden drawing compass')
  await finder.unroute('**/api/photos')
  const ref = await sendFound(finder)

  await checkIn(desk, ref, 'A nick on one leg')
  await expect(await finderRow(finder, ref)).toContainText(t.mine.listed)

  // The owner reports the loss, finds the item and claims it with that report.
  await owner.goto('/report/lost')
  await register(owner, 'Flow Owner')
  await owner.getByLabel(t.report.title).fill('My drawing compass')
  await owner.getByLabel(t.browse.category).selectOption('stationery')
  await fillLost(owner, '200', 'One leg is nicked')
  await owner.getByRole('button', { name: t.report.send }).click()
  await expect(owner.getByRole('status').filter({ hasText: t.report.saved })).toBeVisible()
  await owner.goto(`/items/${ref}`)
  await expect(owner.getByText('A nick on one leg')).toHaveCount(0)
  await owner.getByRole('link', { name: t.item.claim }).click()
  await expect(owner.getByText(t.claim.cost('KES 200'), { exact: false })).toBeVisible()
  await owner.getByRole('button', { name: t.claim.send }).click()
  await expect(owner.getByText(t.claim.state.pending('Library Desk'))).toBeVisible()

  await review(desk, ref)
  await expect(desk.getByText('One leg is nicked')).toBeVisible()
  await expect(desk.getByText('A nick on one leg')).toBeVisible()
  await approve(desk, 'Flow Owner', 'KES 200')
  await expect(await finderRow(finder, ref)).toContainText(t.mine.earningDue('KES 160'))

  // The owner pays, and is shown a code.
  await owner.reload()
  await expect(owner.getByText(t.pickup.pay.amount('KES 200'))).toBeVisible()
  await expect(owner.getByText(t.item.toFinder('160'))).toBeVisible()
  await expect(owner.getByText(t.item.toDesk('40'))).toBeVisible()
  await expect(owner.getByText(t.item.demoMoney)).toBeVisible()
  await owner.getByRole('button', { name: t.pickup.pay.action('KES 200') }).click()
  const code = await readCode(owner)
  // The button has gone, and the new state is read out.
  await expect(owner.getByRole('main')).toBeFocused()
  await expect(owner.getByRole('status').filter({ hasText: t.claim.state.paid('Library Desk') })).toHaveCount(1)
  await expect(await finderRow(finder, ref)).toContainText(t.mine.earningHeld('KES 160'))

  await handOver(desk, ref, code, t.desk.pickup.held('KES 200'))
  await owner.reload()
  await expect(owner.getByText(t.claim.state.collected)).toBeVisible()
  await expect(owner.getByText(code.slice(0, 3))).toBeHidden()
  await expect(await finderRow(finder, ref)).toContainText(t.mine.earned('KES 160'))
  await finder.goto('/mine/notifications')
  await expect(finder.getByText(t.notifications.types.reward_released(ref))).toBeVisible()

  await test.step('a waived claim: nothing is paid and there is no reward', async () => {
    await finder.goto('/report/found')
    await fillFound(finder, 'Flow Owner ID', 'id_card')
    const card = await sendFound(finder)
    await checkIn(desk, card, 'Admission number ends in 17')

    await owner.goto(`/items/${card}`)
    // An ID card has no name in public.
    await expect(owner.getByRole('heading', { level: 1, name: t.item.idCardTitle('found') })).toBeVisible()
    await owner.getByRole('link', { name: t.item.claim }).click()
    await fillLost(owner, '100', 'My admission number ends in 17')
    await owner.getByRole('checkbox', { name: t.claim.waive }).check()
    await owner.getByRole('radio', { name: t.claim.reasons.id_card }).check()
    await owner.getByRole('button', { name: t.claim.send }).click()
    await expect(owner.getByText(t.claim.waiverAsked)).toBeVisible()

    await review(desk, card)
    await expect(desk.getByText(t.desk.claim.waiverAsked(t.desk.claim.waiveReasons.id_card))).toBeVisible()
    await desk.getByRole('button', { name: t.desk.claim.waive }).click()
    await expect(desk.getByRole('dialog')).toContainText(t.desk.claim.waiveText)
    await desk.getByRole('dialog').getByRole('button', { name: t.desk.claim.waive }).click()
    await expect(desk.getByRole('status').filter({ hasText: t.desk.claim.waived('Flow Owner') })).toBeVisible()

    await owner.reload()
    const cardCode = await readCode(owner)
    await expect(owner.getByText(t.claim.waived)).toBeVisible()
    await expect(owner.getByText(t.pickup.noFee)).toBeVisible()
    await expect(owner.getByRole('button', { name: /KES/ })).toHaveCount(0)
    await handOver(desk, card, cardCode, t.desk.pickup.free)

    await expect(await finderRow(finder, card)).not.toContainText('KES')
    await finder.goto('/mine/notifications')
    await expect(finder.getByText(t.notifications.types.reward_waived(card))).toBeVisible()
  })

  await test.step('a walk-in: the owner pays the desk share only', async () => {
    await desk.goto('/desk')
    await desk.getByRole('link', { name: t.desk.walkIn }).click()
    await desk.getByLabel(t.browse.category).selectOption('stationery')
    await desk.getByLabel(t.desk.intake.title).fill('Set of stencils')
    await desk.getByLabel(t.desk.intake.where).selectOption('cafeteria')
    await desk.getByLabel(t.desk.intake.marks).fill('One corner is taped')
    await addPhoto(desk)
    await desk.getByRole('button', { name: t.desk.intake.walkInSend }).click()
    await expect(desk.getByRole('status').filter({ hasText: t.desk.intake.done })).toBeVisible()
    await expect(desk.getByRole('link', { name: t.desk.intake.another })).toBeVisible()
    const walkIn = new URL(desk.url()).pathname.split('/')[3]!

    await owner.goto(`/items/${walkIn}`)
    await expect(owner.getByText(t.item.costWalkIn('KES 10'))).toBeVisible()
    await owner.getByRole('link', { name: t.item.claim }).click()
    await expect(owner.getByText(t.claim.costWalkIn, { exact: false })).toBeVisible()
    await fillLost(owner, '200', 'Tape on a corner')
    await owner.getByRole('button', { name: t.claim.send }).click()
    await expect(owner.getByText(t.claim.state.pending('Library Desk'))).toBeVisible()

    await review(desk, walkIn)
    await desk.getByRole('button', { name: t.desk.claim.approve, exact: true }).click()
    await expect(desk.getByRole('dialog')).toContainText(t.desk.claim.noFinder)
    await desk.getByRole('dialog').getByRole('button', { name: t.desk.claim.keep }).click()
    await approve(desk, 'Flow Owner', 'KES 40')

    await owner.reload()
    await expect(owner.getByText(t.pickup.pay.amount('KES 40'))).toBeVisible()
    await expect(owner.getByText(t.item.toDesk('40'))).toBeVisible()
    await expect(owner.getByText(t.item.toFinder(''), { exact: false })).toHaveCount(0)
    await owner.getByRole('button', { name: t.pickup.pay.action('KES 40') }).click()
    await handOver(desk, walkIn, await readCode(owner), t.desk.pickup.held('KES 40'))
  })

  // Signing out leaves nothing of the finder's behind.
  await finder.goto('/mine')
  await expect(finder.getByText(t.mine.earned('KES 160'))).toBeVisible()
  await finder.getByRole('button', { name: /^Your account/ }).click()
  await finder.getByRole('button', { name: t.account.signOut }).click()
  await expect(finder).toHaveURL(/\/(\?campus=main)?$/)
  await finder.goBack()
  await expect(finder.getByText(t.mine.earned('KES 160'))).toBeHidden()
  await finder.goto('/mine')
  await expect(finder).toHaveURL(/\/signin\?next=%2Fmine$/)

  await Promise.all([finder, owner, desk].map((page) => page.context().close()))
})
