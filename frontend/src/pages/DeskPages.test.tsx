import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import type { DeskClaim, QueueRow, Role } from '../lib/types.ts'
import { failure, fakeApi, item, renderApp } from '../test/app.tsx'

beforeEach(() => signIn('abc'))
afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const person = (role: Role, desk: string | null = role === 'staff' ? 'desk1' : null) => ({
  id: 'me',
  name: 'Sam',
  email: 'sam@example.test',
  role,
  desk,
})

const queued = (changes: Partial<QueueRow> = {}): QueueRow => ({
  ...item({ view: 'staff' }),
  privateMarks: 'A nick',
  pickup: null,
  claims: { count: 2, oldestAt: new Date(Date.now() - 5 * 3_600_000).toISOString(), waiverAsked: true },
  ...changes,
})

/** A signed-in person at a made-up desk. */
function desk(role: Role, answer: (url: URL, init?: RequestInit) => Response | undefined = () => undefined) {
  return fakeApi((url, init) => {
    if (url.pathname === '/api/auth/me') return Response.json(person(role))
    const given = answer(url, init)
    if (given) return given
    if (url.pathname === '/api/desk/queue') return Response.json({ items: [queued()], nextCursor: null })
    if (url.pathname === '/api/me/notifications') return Response.json({ items: [], nextCursor: null, unread: 0 })
    return undefined
  })
}

describe('who may open the desk', () => {
  it('says so to someone without the role, and asks the desk for nothing', async () => {
    const asked = desk('user')
    renderApp('/desk')

    expect(await screen.findByRole('heading', { level: 1, name: t.desk.staffOnly })).toBeInTheDocument()
    expect(asked.filter((path) => path.startsWith('/api/desk'))).toEqual([])
  })

  it('sends a visitor to sign in and back', async () => {
    signOut()
    desk('staff')
    const router = renderApp('/desk?view=shelf')

    await waitFor(() => expect(router.state.location.pathname).toBe('/signin'))
    expect(router.state.location.search).toBe('?next=%2Fdesk%3Fview%3Dshelf')
  })
})

describe('a printed tag', () => {
  const card = item({ view: 'staff', category: 'id_card', title: 'Card of A. Person', status: 'at_desk' })
  const shows = (changes = {}) =>
    desk('staff', (url) => (url.pathname === '/api/items/LF-0001' ? Response.json({ ...card, ...changes }) : undefined))

  it('carries no name from an ID card, and nothing the desk noted', async () => {
    shows({ privateMarks: 'A nick' })
    renderApp('/desk/items/LF-0001/tag')

    const tag = await screen.findByRole('article')
    expect(tag).toHaveTextContent(`LF-0001${t.item.idCardTitle('found')}Library Desk`)
    expect(tag).not.toHaveTextContent('A. Person')
    expect(tag).not.toHaveTextContent('A nick')
    expect(within(tag).getByRole('img', { name: t.desk.tag.qr('LF-0001') })).toBeInTheDocument()
  })

  it('is not made for an item the desk does not hold', async () => {
    shows({ status: 'returned' })
    const router = renderApp('/desk/items/LF-0001/tag')

    await waitFor(() => expect(router.state.location.pathname).toBe('/desk/items/LF-0001'))
  })
})

describe('the desk lists', () => {
  it('lead with what to do, and keep the view in the address', async () => {
    const asked = desk('staff')
    const router = renderApp('/desk')

    expect(await screen.findByRole('heading', { level: 1, name: 'Library Desk' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: t.desk.heading.claims })
    expect(within(list).getByText('2 claims, oldest 5 hours ago')).toBeInTheDocument()
    expect(within(list).getByText(t.desk.row.waiverAsked)).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: `${t.desk.actions.compare} LF-0001` })).toHaveAttribute(
      'href',
      '/desk/items/LF-0001',
    )

    await userEvent.click(screen.getByRole('link', { name: t.desk.views.incoming }))
    await waitFor(() => expect(asked).toContain('/api/desk/queue?view=incoming'))
    expect(router.state.location.search).toBe('?view=incoming')
  })

  it('open an item by its reference, and say when it is not for this desk', async () => {
    desk('staff', (url) => (url.pathname === '/api/items/LF-0012' ? failure(404, 'NOT_FOUND') : undefined))
    const router = renderApp('/desk')
    const box = await screen.findByRole('textbox', { name: t.desk.searchLabel })

    await userEvent.type(box, 'hello{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(t.desk.searchInvalid('LF-0012'))

    await userEvent.clear(box)
    await userEvent.type(box, 'lf-12{Enter}')
    expect(await screen.findByRole('heading', { level: 1, name: t.desk.notHere('LF-0012') })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/desk/items/LF-0012')
  })

  it('name the desk that holds an item of another', async () => {
    desk('staff', (url) =>
      url.pathname === '/api/items/LF-0001' ? Response.json(item({ desk: 'desk2' })) : undefined,
    )
    renderApp('/desk/items/LF-0001')

    expect(
      await screen.findByRole('heading', { level: 1, name: t.desk.otherDesk('LF-0001', t.claim.theDesk) }),
    ).toBeInTheDocument()
  })

  it('tell someone who claimed an item that a colleague must deal with it', async () => {
    desk('staff', (url) => (url.pathname === '/api/items/LF-0001' ? Response.json(item()) : undefined))
    renderApp('/desk/items/LF-0001')

    expect(await screen.findByRole('heading', { level: 1, name: t.desk.conflict.claimed })).toBeInTheDocument()
    expect(screen.getByText(t.desk.conflict.hint)).toBeInTheDocument()
  })
})

describe('checking an item in', () => {
  it('asks for the private marks and a photo before anything is sent', async () => {
    const reported = queued({ status: 'reported', expiresAt: new Date(Date.now() + 3_600_000).toISOString() })
    const asked = desk('staff', (url) =>
      url.pathname === '/api/items/LF-0001' ? Response.json(reported) : undefined,
    )
    renderApp('/desk/items/LF-0001')

    await userEvent.click(await screen.findByRole('button', { name: t.desk.intake.send }))
    expect(screen.getByRole('textbox', { name: t.desk.intake.marks })).toHaveFocus()

    await userEvent.type(screen.getByRole('textbox', { name: t.desk.intake.marks }), 'A nick')
    await userEvent.click(screen.getByRole('button', { name: t.desk.intake.send }))
    expect(await screen.findByText(t.desk.intake.photoNeeded)).toBeInTheDocument()
    expect(asked.some((path) => path.includes('check-in'))).toBe(false)
  })
})

const claim = (id: string, name: string, changes: Partial<DeskClaim> = {}): DeskClaim => ({
  id,
  status: 'pending',
  createdAt: '2026-01-16T09:00:00Z',
  rejectReason: null,
  rejectCode: null,
  claimant: { name },
  claimantWorksHere: false,
  waiverRequest: null,
  waiver: null,
  lostReport: {
    ...item({ ref: 'LF-0002', type: 'lost', status: 'matched', title: `${name}'s phone`, reward: 700 }),
    details: { contents: '', marks: `${name} says cracked`, lastSpot: '' },
    createdAt: '2026-01-14T09:00:00Z',
  },
  dispute: null,
  paidAt: null,
  expiresAt: null,
  payment: null,
  uncollected: false,
  locked: false,
  reportedBeforeListing: true,
  editedAfterListing: false,
  ...changes,
})

describe('comparing claims', () => {
  const held = queued({ listedAt: '2026-01-15T09:00:00Z' })
  // Newest first, as the API sends them.
  const two = [
    claim('c2', 'Brian', {
      reportedBeforeListing: false,
      editedAfterListing: true,
      claimantWorksHere: true,
      lostReport: { ...claim('x', 'Brian').lostReport, createdAt: '2026-01-15T11:00:00Z' },
    }),
    claim('c1', 'Achieng'),
  ]
  const claimsApi = (decide: () => Response, claims: () => DeskClaim[] = () => two) =>
    desk('staff', (url, init) => {
      if (url.pathname === '/api/items/LF-0001') return Response.json(held)
      if (url.pathname === '/api/desk/items/LF-0001/claims') return Response.json({ items: claims(), nextCursor: null })
      return init?.method === 'POST' ? decide() : undefined
    })

  it('shows each claimant’s words beside the record, with the facts about timing', async () => {
    claimsApi(() => Response.json({}))
    renderApp('/desk/items/LF-0001')

    const who = await screen.findByRole('group', { name: t.desk.claim.claimants })
    const [first, second] = within(who).getAllByRole('button')
    expect(first).toHaveTextContent(`Achieng${t.desk.claim.before('1 day')}`)
    expect(second).toHaveTextContent(t.desk.claim.after('2 hours'))
    expect(second).toHaveTextContent(t.desk.claim.edited)
    expect(second).toHaveTextContent(t.desk.claim.worksHere)
    expect(screen.getByText('Achieng says cracked')).toBeInTheDocument()
    expect(screen.getByText('Brian says cracked')).toBeInTheDocument()
    expect(screen.getByText('A nick')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: t.desk.claim.by('Achieng') })).toBeInTheDocument()

    // The one picked is the one that is decided.
    await userEvent.click(second!)
    await userEvent.click(screen.getByRole('button', { name: t.desk.claim.approve }))
    expect(screen.getByRole('dialog', { name: t.desk.claim.approveTitle('Brian') })).toBeInTheDocument()
  })

  it('shows one claimant at a time when there are more than two', async () => {
    claimsApi(
      () => Response.json({}),
      () => [claim('c3', 'Chebet'), ...two],
    )
    renderApp('/desk/items/LF-0001')

    expect(await screen.findByText('Achieng says cracked')).toBeInTheDocument()
    expect(screen.queryByText('Chebet says cracked')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Chebet/ }))
    expect(screen.getByText('Chebet says cracked')).toBeInTheDocument()
    expect(screen.queryByText('Achieng says cracked')).not.toBeInTheDocument()
  })

  it('asks before rejecting, needs a reason, and shows the new state if someone got there first', async () => {
    let left = two
    const asked = claimsApi(
      () => {
        left = [two[0]!, claim('c1', 'Achieng', { status: 'withdrawn' })]
        return failure(409, 'INVALID_STATE')
      },
      () => left,
    )
    renderApp('/desk/items/LF-0001')

    await userEvent.click(await screen.findByRole('button', { name: t.desk.claim.reject }))
    const dialog = screen.getByRole('dialog', { name: t.desk.claim.rejectTitle('Achieng') })
    await userEvent.click(within(dialog).getByRole('button', { name: t.desk.claim.reject }))
    expect(asked.some((path) => path.includes('reject'))).toBe(false)

    await userEvent.type(within(dialog).getByRole('textbox'), 'Marks do not match')
    await userEvent.click(within(dialog).getByRole('button', { name: t.desk.claim.reject }))

    expect(await screen.findByRole('alert')).toHaveTextContent(t.desk.changed)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: t.desk.claim.by('Brian') })).toBeInTheDocument()
  })

  it('says why someone with an interest cannot decide', async () => {
    claimsApi(() => failure(403, 'CONFLICT_OF_INTEREST'))
    renderApp('/desk/items/LF-0001')

    await userEvent.click(await screen.findByRole('button', { name: t.desk.claim.approve }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(t.desk.claim.approveText('KES 700', 48))
    await userEvent.click(within(dialog).getByRole('button', { name: t.desk.claim.approve }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(t.errors.CONFLICT_OF_INTEREST)
  })
})

describe('handing over', () => {
  const ready = queued({ status: 'ready_for_pickup', listedAt: '2026-01-15T09:00:00Z', claims: null })
  const paid = claim('c1', 'Achieng', {
    status: 'paid',
    paidAt: '2026-01-17T09:00:00Z',
    payment: { status: 'escrowed', amount: 700, finderShare: 560, deskShare: 140 },
  })
  const pickupApi = (answer: (body: unknown) => Response, current: () => DeskClaim = () => paid) => {
    const sent: unknown[] = []
    desk('staff', (url, init) => {
      if (url.pathname === '/api/items/LF-0001') return Response.json(ready)
      if (url.pathname === '/api/desk/items/LF-0001/claims') {
        return Response.json({ items: [current()], nextCursor: null })
      }
      if (url.pathname !== '/api/desk/pickup') return undefined
      sent.push(JSON.parse(init?.body as string))
      return answer(sent.at(-1))
    })
    return sent
  }
  const send = async () => {
    await userEvent.click(screen.getByRole('button', { name: t.desk.pickup.send }))
    await userEvent.click(screen.getByRole('button', { name: t.desk.pickup.confirm }))
  }

  it('takes a pasted code, asks first, and says how many tries are left', async () => {
    const sent = pickupApi(() =>
      Response.json({ error: { code: 'WRONG_CODE', fields: { triesLeft: '4' } } }, { status: 409 }),
    )
    renderApp('/desk/items/LF-0001')

    const box = await screen.findByRole('textbox', { name: t.desk.pickup.code })
    await userEvent.click(screen.getByRole('button', { name: t.desk.pickup.send }))
    expect(screen.getByText(t.desk.pickup.codeShort(6))).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await userEvent.click(box)
    await userEvent.paste('482 913')
    expect(box).toHaveValue('482913')
    await send()

    expect(await screen.findByText(t.errors.WRONG_CODE(4))).toBeInTheDocument()
    expect(sent).toEqual([{ ref: 'LF-0001', code: '482913' }])
    expect(box).toHaveValue('')
    expect(box).toHaveFocus()
  })

  it('leads from a locked code to issuing a new one', async () => {
    let locked = false
    pickupApi(
      () => {
        locked = true
        return failure(409, 'CODE_LOCKED')
      },
      () => ({ ...paid, locked }),
    )
    renderApp('/desk/items/LF-0001')

    await userEvent.type(await screen.findByRole('textbox', { name: t.desk.pickup.code }), '000000')
    await send()

    expect(await screen.findByText(t.desk.pickup.locked)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: t.desk.pickup.code })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.desk.pickup.reissue })).toBeInTheDocument()
  })

  it('offers nothing while a dispute is open', async () => {
    pickupApi(
      () => Response.json({}),
      () => ({ ...paid, payment: { ...paid.payment!, status: 'disputed' } }),
    )
    renderApp('/desk/items/LF-0001')

    expect(await screen.findByText(t.desk.pickup.disputed)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: t.desk.pickup.code })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.desk.pickup.refund })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.desk.pickup.reissue })).not.toBeInTheDocument()
  })
})
