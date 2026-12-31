import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { getToken, signIn, signOut } from '../lib/session.ts'
import { failure, fakeApi, renderApp } from '../test/app.tsx'

afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const student = { id: 'u1', name: 'Demo Student', email: 'user@demo.test', role: 'user', desk: null }

describe('signing in', () => {
  it('goes back to the address it came from, query and all', async () => {
    fakeApi((url) => (url.pathname === '/api/auth/demo' ? Response.json({ token: 'abc', user: student }) : undefined))
    const router = renderApp(`/signin?next=${encodeURIComponent('/items/LF-0001?x=1')}`)

    await userEvent.click(await screen.findByRole('button', { name: t.account.tryAs.user }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/items/LF-0001'))
    expect(router.state.location.search).toBe('?x=1')
    expect(getToken()).toBe('abc')
  })

  it('never goes to another site', async () => {
    fakeApi(() => undefined)
    signIn('abc')
    const router = renderApp(`/signin?next=${encodeURIComponent('//evil.test/x')}`)

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('keeps what was typed, marks the empty box and moves to it', async () => {
    const asked = fakeApi(() => failure(401, 'BAD_CREDENTIALS'))
    renderApp('/signin')
    const email = screen.getByLabelText(t.account.email)
    const password = screen.getByLabelText(t.account.password)

    await userEvent.type(email, 'a@b.co')
    await userEvent.click(screen.getByRole('button', { name: t.account.signIn }))

    expect(password).toHaveFocus()
    expect(password).toHaveAccessibleDescription(t.fields.required)
    expect(asked).not.toContain('/api/auth/login')

    await userEvent.type(password, 'wrong password{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.BAD_CREDENTIALS)
    expect(email).toHaveValue('a@b.co')
  })

  it('asks people on the public demo for made-up details', async () => {
    fakeApi(() => undefined)
    renderApp('/register')

    expect(await screen.findByText(t.account.demoRegister)).toBeInTheDocument()
  })
})

describe('a blocked account', () => {
  it('is told so, and can carry on signed out', async () => {
    fakeApi((url, init) =>
      new Headers(init?.headers).has('Authorization') && url.pathname !== '/api/meta' ? failure(403, 'BANNED') : undefined,
    )
    signIn('abc')
    const router = renderApp('/items/LF-0001')

    expect(await screen.findByRole('heading', { name: t.account.blocked })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: t.account.goOn }))

    expect(router.state.location.pathname).toBe('/')
    expect(screen.queryByRole('heading', { name: t.account.blocked })).not.toBeInTheDocument()
  })
})
