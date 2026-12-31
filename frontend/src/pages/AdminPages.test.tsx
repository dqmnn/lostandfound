import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../lib/i18n/index.ts'
import { signIn, signOut } from '../lib/session.ts'
import type { AdminUser, Role } from '../lib/types.ts'
import { fakeApi, renderApp } from '../test/app.tsx'

beforeEach(() => signIn('abc'))
afterEach(() => {
  signOut()
  vi.unstubAllGlobals()
})

const account = (id: string, name: string, changes: Partial<AdminUser> = {}): AdminUser => ({
  id,
  name,
  email: null as unknown as string,
  phone: null,
  role: 'user',
  desk: null,
  banned: false,
  demo: false,
  createdAt: '2026-01-10T09:00:00Z',
  ...changes,
})

function admin(role: Role = 'admin') {
  const sent: unknown[] = []
  const users = [
    account('me', 'Ada', { role: 'admin' }),
    account('u1', 'Ben'),
    account('u2', 'Demo Student', { demo: true, email: 'user@demo.test' }),
  ]
  const asked = fakeApi((url, init) => {
    if (url.pathname === '/api/auth/me') return Response.json({ id: 'me', name: 'Ada', role, desk: null })
    if (url.pathname === '/api/admin/users') return Response.json({ items: users, nextCursor: null })
    if (url.pathname === '/api/me/notifications') return Response.json({ items: [], nextCursor: null, unread: 0 })
    if (url.pathname === '/api/admin/users/u1') {
      sent.push(JSON.parse(init?.body as string))
      return Response.json(users[1])
    }
    return undefined
  })
  return { asked, sent }
}

const rowOf = (name: string) => screen.getByRole('heading', { name }).closest('li')!

describe('admin pages', () => {
  it('are closed to desk staff', async () => {
    const { asked } = admin('staff')
    renderApp('/admin/users')

    expect(await screen.findByRole('heading', { level: 1, name: t.desk.adminOnly })).toBeInTheDocument()
    expect(asked.filter((path) => path.startsWith('/api/admin'))).toEqual([])
  })

  it('offer no change to one’s own account or a demo one, and say contacts are hidden', async () => {
    admin()
    renderApp('/admin/users')

    await screen.findByRole('heading', { name: 'Ben' })
    expect(within(rowOf('Ada')).queryByRole('button')).not.toBeInTheDocument()
    expect(within(rowOf('Ada')).getByText(t.admin.users.you)).toBeInTheDocument()
    expect(within(rowOf('Demo Student')).queryByRole('button')).not.toBeInTheDocument()
    expect(within(rowOf('Ben')).getByText(t.desk.contact.hidden)).toBeInTheDocument()
  })

  it('ask before blocking, and need a desk for new staff', async () => {
    const { sent } = admin()
    renderApp('/admin/users')
    await screen.findByRole('heading', { name: 'Ben' })

    await userEvent.click(within(rowOf('Ben')).getByRole('button', { name: t.admin.users.changeRole }))
    let dialog = screen.getByRole('dialog')
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: t.admin.users.role }), 'staff')
    await userEvent.click(within(dialog).getByRole('button', { name: t.admin.users.save }))
    expect(sent).toEqual([])
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: t.admin.users.desk }), 'desk1')
    await userEvent.click(within(dialog).getByRole('button', { name: t.admin.users.save }))
    expect(await screen.findByText(t.admin.users.roleChanged('Ben'))).toHaveAttribute('role', 'status')

    await userEvent.click(within(rowOf('Ben')).getByRole('button', { name: t.admin.users.block }))
    dialog = screen.getByRole('dialog', { name: t.admin.users.blockTitle('Ben') })
    await userEvent.click(within(dialog).getByRole('button', { name: t.admin.users.block }))

    expect(await screen.findByText(t.admin.users.blockedDone('Ben'))).toBeInTheDocument()
    expect(sent).toEqual([{ role: 'staff', desk: 'desk1' }, { banned: true }])
  })
})
