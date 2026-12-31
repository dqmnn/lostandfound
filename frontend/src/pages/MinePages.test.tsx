import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { getToken, signIn, signOut } from '../lib/session.ts'
import { fakeApi, item, renderApp } from '../test/app.tsx'

beforeEach(() => signIn('abc'))
afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const user = { id: 'u1', name: 'Demo Student', email: 'user@demo.test', role: 'user', desk: null }
const found = { ...item({ view: 'owner', ref: 'LF-0003', title: 'Black wallet', status: 'returned' }), earning: { status: 'released', amount: 320 } }
const reported = { ...item({ view: 'owner', ref: 'LF-0004', title: 'Keys', status: 'reported' }), earning: null }
const notice = { id: 'n1', type: 'reward_released', ref: 'LF-0003', claimId: 'c9', read: false, createdAt: '2026-01-15T09:00:00Z' }

function api(items: object[]) {
  return fakeApi((url) => {
    if (url.pathname === '/api/auth/me') return Response.json(user)
    if (url.pathname === '/api/me/items') return Response.json({ items, nextCursor: null })
    if (url.pathname === '/api/me/claims') return Response.json({ items: [], nextCursor: null })
    if (url.pathname === '/api/me/matches') return Response.json({ items: [], nextCursor: null })
    if (url.pathname === '/api/me/notifications') {
      return Response.json({ items: [notice], nextCursor: null, unread: 1 })
    }
    if (url.pathname === '/api/me/notifications/read') return Response.json({ unread: 0 })
    return undefined
  })
}

describe('my items', () => {
  it('puts what needs doing first, and says what a finder has earned', async () => {
    api([found, reported])
    renderApp('/mine')

    const todo = await screen.findByRole('list', { name: t.mine.todo })
    expect(within(todo).getByRole('link', { name: `${t.mine.slip} LF-0004` })).toHaveAttribute(
      'href',
      '/items/LF-0004/slip',
    )
    expect(within(todo).queryByText('Black wallet')).not.toBeInTheDocument()
    expect(screen.getByText(t.mine.earned('KES 320'))).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: t.notifications.unreadLink(1) })).toBeInTheDocument()
  })

  it('says what to do when there is nothing', async () => {
    api([])
    renderApp('/mine')

    expect(await screen.findByRole('heading', { name: t.mine.empty })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: t.report.choose })).toHaveAttribute('href', '/report')
  })

  it('leads from a notification to its place and marks it read', async () => {
    const asked = api([found])
    const router = renderApp('/mine/notifications')

    await userEvent.click(await screen.findByText(t.notifications.types.reward_released('LF-0003')))

    expect(router.state.location.pathname).toBe('/items/LF-0003')
    await waitFor(() => expect(asked).toContain('/api/me/notifications/read'))
  })

  it('leaves nothing private on screen or in the cache after signing out', async () => {
    api([found, reported])
    const router = renderApp('/mine')
    await screen.findByText('Black wallet')

    // jsdom applies no styles, so it has both the phone's button and the top bar's.
    const [account] = await screen.findAllByRole('button', { name: t.account.named(user.name) })
    await userEvent.click(account!)
    await userEvent.click(screen.getByRole('button', { name: t.account.signOut }))

    await waitFor(() => expect(getToken()).toBeNull())
    expect(router.state.location.pathname).toBe('/')
    await router.navigate('/mine')
    await waitFor(() => expect(router.state.location.pathname).toBe('/signin'))
    expect(screen.queryByText('Black wallet')).not.toBeInTheDocument()
    expect(screen.queryByText(user.email)).not.toBeInTheDocument()
  })
})
