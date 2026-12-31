import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import type { QueueRow, Role } from '../lib/types.ts'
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
