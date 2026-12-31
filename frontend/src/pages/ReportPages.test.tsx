import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import { fakeApi, item, renderApp } from '../test/app.tsx'

beforeEach(() => signIn('abc'))
afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const label = (text: string) => screen.getByLabelText(text)

describe('reporting a found item', () => {
  it('sends a visitor to sign in, keeping the report it answers', async () => {
    signOut()
    fakeApi(() => undefined)
    const router = renderApp('/report/found?lost=LF-0001')

    await waitFor(() => expect(router.state.location.pathname).toBe('/signin'))
    expect(new URLSearchParams(router.state.location.search).get('next')).toBe('/report/found?lost=LF-0001')
  })

  it('fills in what the public lost report gives, with the minimum from the API', async () => {
    fakeApi((url) =>
      url.pathname === '/api/items/LF-0001'
        ? Response.json(item({ type: 'lost', status: 'searching', desk: null, title: 'Black phone', reward: 900 }))
        : undefined,
    )
    renderApp('/report/found?lost=LF-0001')

    expect(await screen.findByDisplayValue('Black phone')).toBe(label(t.report.title))
    expect(label(t.browse.category)).toHaveValue('electronics')
    expect(label(t.report.desk)).toHaveValue('desk1')
    expect(label(t.report.foundWhere)).toHaveValue('main_library')
    expect(screen.getByText(t.report.finderTerms('KES 500', 80), { exact: false })).toBeInTheDocument()
  })

  it('keeps everything typed when the server finds fault, and moves to it', async () => {
    fakeApi((url) =>
      url.pathname === '/api/items/found'
        ? Response.json({ error: { code: 'VALIDATION', fields: { date: 'in_future' } } }, { status: 400 })
        : undefined,
    )
    renderApp('/report/found')
    await userEvent.type(await screen.findByLabelText(t.report.title), 'Kettle')
    await userEvent.click(screen.getByRole('button', { name: t.report.send }))
    expect(label(t.browse.category)).toHaveFocus()

    await userEvent.selectOptions(label(t.browse.category), 'other')
    await userEvent.selectOptions(label(t.report.desk), 'desk1')
    await userEvent.selectOptions(label(t.report.foundWhere), 'cafeteria')
    await userEvent.click(screen.getByRole('button', { name: t.report.send }))

    await waitFor(() => expect(label(t.report.foundWhen)).toHaveFocus())
    expect(label(t.report.foundWhen)).toHaveAccessibleDescription(t.fields.server.in_future)
    expect(label(t.report.title)).toHaveValue('Kettle')
  })

  it('asks before the typed report is left behind', async () => {
    fakeApi(() => undefined)
    const router = renderApp('/report/found')
    await userEvent.type(await screen.findByLabelText(t.report.title), 'Kettle')

    await router.navigate('/')

    expect(await screen.findByRole('dialog', { name: t.report.leaveTitle })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.report.stay }))
    expect(label(t.report.title)).toHaveValue('Kettle')
    expect(router.state.location.pathname).toBe('/report/found')
  })
})

describe('closing a lost report', () => {
  it('asks first, then closes it once', async () => {
    const report = item({ view: 'owner', type: 'lost', status: 'searching', desk: null, reward: 900 })
    const asked = fakeApi((url) =>
      url.pathname.startsWith('/api/items/LF-0001') ? Response.json(report) : undefined,
    )
    renderApp('/items/LF-0001')

    await userEvent.click(await screen.findByRole('button', { name: t.owner.close.action }))
    expect(asked).not.toContain('/api/items/LF-0001/close')
    const [, confirm] = screen.getAllByRole('button', { name: t.owner.close.action })
    await userEvent.dblClick(confirm!)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(asked.filter((path) => path === '/api/items/LF-0001/close')).toHaveLength(1)
  })
})
