import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { lists } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { User } from '../src/models/User.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, tokenFor, world, type Person } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })

useTestDatabase()

async function setUp() {
  const w = await world(app)
  const patch = (path: string, who: Person, body: object) => w.api.patch(`/api${path}`).set(who.auth).send(body)
  return { w, patch }
}

describe('admin routes', () => {
  it('are for admins only', async () => {
    const { w, patch } = await setUp()
    const reads = ['stats', 'ledger', 'disputes', 'users', 'desks', 'audit']

    for (const who of [w.owner, w.staff]) {
      for (const path of reads) expect((await w.get(`/admin/${path}`, who)).status, path).toBe(403)
      expect((await patch(`/admin/users/${w.owner.id}`, who, { banned: true })).status).toBe(403)
      expect((await w.post('/admin/desks', who, {})).status).toBe(403)
      expect((await patch(`/admin/desks/${w.deskId}`, who, {})).status).toBe(403)
      expect((await w.post('/admin/items/LF-1/dispose', who, { reason: 'x' })).status).toBe(403)
      expect((await w.post(`/admin/disputes/${w.deskId}/resolve`, who, {})).status).toBe(403)
    }
    for (const path of reads) expect((await w.get(`/admin/${path}`, w.admin)).status, path).toBe(200)
    expect((await w.get('/admin/stats')).status).toBe(401)
  })

  it('show the money, the open disputes and the numbers', async () => {
    const { w } = await setUp()
    const { id, ref } = await w.paid()
    await w.post(`/claims/${id}/dispute`, w.owner, { reason: 'Not mine' })

    expect((await w.get('/admin/disputes', w.admin)).body).toMatchObject({
      items: [{ claimId: id, ref, reason: 'Not mine', claimant: { email: w.owner.email }, amount: 500 }],
    })
    expect((await w.get('/admin/ledger', w.admin)).body).toMatchObject({
      items: [{ claimId: id, ref, status: 'disputed', amount: 500, finderShare: 400, deskShare: 100 }],
    })
    expect((await w.get('/admin/stats', w.admin)).body).toMatchObject({
      found: { ready_for_pickup: 1 },
      claims: { paid: 1 },
      money: { disputed: { amount: 500 } },
      disputes: 1,
    })
  })

  it('hide the contact details of people who registered on the public demo', async () => {
    const { w } = await setUp()
    const register = async (demo: boolean) => {
      const email = `visitor-${String(demo)}@people.test`
      const body = { name: 'Visitor', email, phone: '+254 711 222 333', password: 'long enough' }
      const res = await request(testApp({ DEMO_MODE: demo })).post('/api/auth/register').send(body)
      expect(res.body).toMatchObject({ user: { email } })
      return email
    }
    const hidden = await register(true)
    const shown = await register(false)

    const users = await w.get('/admin/users', w.admin)

    expect(users.text).toContain(shown)
    expect(users.text).not.toContain(hidden)
    const { items } = users.body as { items: object[] }
    expect(items.slice(0, 2)).toMatchObject([{ email: shown }, { name: 'Visitor', email: null, phone: null }])

    // The same holds wherever an admin sees a person.
    const visitor = (await User.findOne({ email: hidden }))!
    const auth = { Authorization: `Bearer ${tokenFor(visitor.id)}` }
    const ref = await w.listed({}, { id: visitor.id, name: 'Visitor', email: hidden, phone: '', auth })
    const item = await w.get(`/items/${ref}`, w.admin)
    expect(item.body).toMatchObject({ reporter: { name: 'Visitor', email: null, phone: null } })
  })

  it('page their lists', async () => {
    const { w } = await setUp()
    for (let n = 0; n < lists.pageSize; n++) await person()
    const page = async (cursor = '') =>
      (await w.get(`/admin/users?cursor=${cursor}`, w.admin)).body as { items: { id: string }[]; nextCursor: string }

    const first = await page()
    const second = await page(first.nextCursor)

    expect(first.items).toHaveLength(lists.pageSize)
    expect(second.items.length).toBeGreaterThan(0)
    expect(new Set([...first.items, ...second.items].map((user) => user.id)).size).toBe(
      first.items.length + second.items.length,
    )
  })
})

describe('changing a user', () => {
  it('gives and takes a desk with the staff role, and records it', async () => {
    const { w, patch } = await setUp()
    const change = (body: object) => patch(`/admin/users/${w.owner.id}`, w.admin, body)

    expect((await change({ role: 'staff' })).body).toMatchObject({ error: { fields: { desk: 'required' } } })
    expect((await change({ desk: w.deskId })).status).toBe(400)
    expect((await change({ role: 'staff', desk: w.deskId })).body).toMatchObject({ role: 'staff', desk: w.deskId })
    expect((await w.get('/desk/queue', w.owner)).status).toBe(200)

    expect((await change({ role: 'user' })).body).toMatchObject({ role: 'user', desk: null })
    expect((await w.get('/desk/queue', w.owner)).status).toBe(403)
    expect(await AuditLog.countDocuments({ action: 'user_updated', user: w.owner.id, actor: w.admin.id })).toBe(2)
  })

  it('bans at once', async () => {
    const { w, patch } = await setUp()

    await patch(`/admin/users/${w.owner.id}`, w.admin, { banned: true })

    expect((await w.get('/auth/me', w.owner)).body).toEqual(code('BANNED'))
  })

  it('refuses demo accounts and the admin’s own role', async () => {
    const { w, patch } = await setUp()
    await User.updateOne({ _id: w.finder.id }, { demo: true })

    for (const body of [{ banned: true }, { role: 'admin' }]) {
      expect((await patch(`/admin/users/${w.finder.id}`, w.admin, body)).body).toEqual(code('DEMO_ACCOUNT'))
      expect((await patch(`/admin/users/${w.admin.id}`, w.admin, body)).body).toEqual(code('OWN_ACCOUNT'))
    }
    expect((await patch(`/admin/users/${w.owner.id}`, w.admin, { demo: true })).status).toBe(400)
    expect((await patch('/admin/users/nonsense', w.admin, {})).status).toBe(404)
  })
})

describe('desks', () => {
  it('can be added and changed, keeping their campus', async () => {
    const { w, patch } = await setUp()
    const hours = { days: [1, 2], open: '09:00', close: '16:00' }
    const fields = { campus: w.campus, name: 'Gate Desk', place: 'Main gate', hours }

    expect((await w.post('/admin/desks', w.admin, { ...fields, campus: 'nowhere' })).status).toBe(400)
    const backwards = { ...fields, hours: { ...hours, close: '08:00' } }
    expect((await w.post('/admin/desks', w.admin, backwards)).status).toBe(400)
    const made = await w.post('/admin/desks', w.admin, fields)
    expect(made.status).toBe(201)

    const { id } = made.body as { id: string }
    const res = await patch(`/admin/desks/${id}`, w.admin, { name: 'North Gate Desk', campus: 'town' })

    expect(res.body).toEqual({ id, ...fields, name: 'North Gate Desk' })
    expect(await AuditLog.countDocuments({ desk: id })).toBe(2)
  })
})

describe('searching users', () => {
  it('matches names and emails as typed, but never an email that is hidden', async () => {
    const w = await world(app)
    const word = `zed${Date.now()}`
    await User.create([
      { name: `Ann ${word}.x`, email: `ann.${word}@people.test`, passwordHash: 'not used' },
      { name: 'Ben', email: `ben.${word}@people.test`, passwordHash: 'not used' },
      { name: 'Cy', email: `cy.${word}@people.test`, passwordHash: 'not used', contactHidden: true },
    ])
    const names = async (q: string) => {
      const res = await w.get(`/admin/users?q=${encodeURIComponent(q)}`, w.admin)
      return (res.body as { items: { name: string }[] }).items.map((each) => each.name).sort()
    }

    expect(await names(word.toUpperCase())).toEqual([`Ann ${word}.x`, 'Ben'])
    expect(await names(`${word}.x`)).toEqual([`Ann ${word}.x`])
    expect(await names(`cy.${word}`)).toEqual([])
    expect(await names('Cy')).toContain('Cy')
  })
})
