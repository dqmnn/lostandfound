import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import { failure, fakeApi, item, renderApp } from '../test/app.tsx'

afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const feed = (titles: string[], nextCursor: string | null = null) =>
  Response.json({
    items: titles.map((title, index) => item({ ref: `LF-000${index + 1}`, title })),
    nextCursor,
    counts: { found: titles.length, lost: 2 },
  })

const searches = (asked: string[]) => asked.filter((path) => path.includes('q='))

describe('Browse', () => {
  it('asks once when typing pauses, and keeps the search in the address', async () => {
    const asked = fakeApi(() => feed(['Silver phone']))
    const router = renderApp('/')

    await userEvent.type(await screen.findByRole('searchbox'), 'phone')

    await waitFor(() => expect(searches(asked)).toHaveLength(1))
    expect(searches(asked)[0]).toContain('q=phone')
    expect(router.state.location.search).toBe('?campus=main&q=phone')
  })

  it('never shows the answer to an older search over a newer one', async () => {
    let answerSlow: (response: Response) => void = () => {}
    fakeApi((url) => {
      if (url.searchParams.get('q') === 'old') return new Promise<Response>((resolve) => (answerSlow = resolve))
      return feed(url.searchParams.get('q') === 'new' ? ['New answer'] : ['First'])
    })
    renderApp('/')
    const box = await screen.findByRole('searchbox')

    await userEvent.type(box, 'old{Enter}')
    await userEvent.clear(box)
    await userEvent.type(box, 'new{Enter}')
    await screen.findByRole('link', { name: /New answer/ })
    answerSlow(feed(['Old answer']))

    await expect(screen.findByRole('link', { name: /Old answer/ }, { timeout: 200 })).rejects.toThrow()
    expect(screen.getByRole('link', { name: /New answer/ })).toBeInTheDocument()
  })

  it('reads filters from the address and leaves out what the API would refuse', async () => {
    const asked = fakeApi(() => feed([]))
    renderApp('/?type=lost&campus=town&category=nonsense&location=cafeteria&from=yesterday')

    await screen.findByText(t.browse.noMatch)

    expect(asked).toContain('/api/items?type=lost&campus=town&location=cafeteria')
  })

  it('remembers the campus and narrows by the filters in the sheet', async () => {
    const asked = fakeApi(() => feed(['Silver phone']))
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: /Main campus/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Town campus' }))
    await userEvent.click(screen.getByRole('button', { name: t.browse.filters }))
    await userEvent.selectOptions(screen.getByLabelText(t.browse.category), 'other')
    await userEvent.click(screen.getByRole('button', { name: t.browse.apply }))

    await waitFor(() => expect(asked).toContain('/api/items?type=found&campus=town&category=other'))
    expect(localStorage.getItem('campus')).toBe('town')
    expect(screen.getByRole('button', { name: t.browse.filtersOn(1) })).toBeInTheDocument()
  })

  it('loads the next page with a button', async () => {
    fakeApi((url) =>
      url.searchParams.has('cursor')
        ? Response.json({ items: [item({ ref: 'LF-0009', title: 'Later one' })], nextCursor: null })
        : feed(['Silver phone'], 'abc'),
    )
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: t.browse.more }))

    expect(await screen.findByRole('link', { name: /Later one/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.browse.more })).not.toBeInTheDocument()
  })

  it('says what went wrong and tries again', async () => {
    let fail = true
    fakeApi(() => (fail ? failure(500, 'INTERNAL') : feed(['Silver phone'])))
    renderApp('/')

    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.INTERNAL)
    fail = false
    await userEvent.click(screen.getByRole('button', { name: t.retry }))

    expect(await screen.findByRole('link', { name: /Silver phone/ })).toBeInTheDocument()
  })

  it.each([
    ['user', false],
    ['staff', true],
  ])('shows the desk link to the right people (%s)', async (role, shown) => {
    signIn('abc')
    fakeApi((url) => (url.pathname === '/api/auth/me' ? Response.json({ id: '1', role }) : feed([])))
    renderApp('/')

    const nav = (await screen.findAllByRole('navigation', { name: t.nav.main }))[0]!
    if (shown) expect(await within(nav).findByRole('link', { name: t.nav.desk })).toBeInTheDocument()
    else expect(within(nav).queryByRole('link', { name: t.nav.desk })).not.toBeInTheDocument()
  })
})
