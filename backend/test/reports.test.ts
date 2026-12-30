import { describe, expect, it } from 'vitest'
import { categories, categoryKeys, time } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Item } from '../src/models/Item.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { world } from './world.ts'

const app = testApp()
const notFound = { error: { code: 'NOT_FOUND', fields: {} } }

useTestDatabase()

describe('reporting a found item', () => {
  it('gives it a reference and keeps it hidden until check-in', async () => {
    const w = await world(app)

    const res = await w.post('/items/found', w.finder, w.foundReport())

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ status: 'reported', view: 'owner', campus: w.campus })
    const { ref, expiresAt } = res.body as { ref: string; expiresAt: string }
    expect(ref).toMatch(/^LF-\d{4,}$/)
    const hours = (Date.parse(expiresAt) - Date.now()) / 3_600_000
    expect(hours).toBeCloseTo(time.reportExpiryHours, 1)
    expect(await AuditLog.countDocuments({ actor: w.finder.id, action: 'report_found' })).toBe(1)

    const missing = await w.get('/items/LF-999999', w.owner)
    for (const who of [undefined, w.owner, w.otherStaff]) {
      const hidden = await w.get(`/items/${ref}`, who)
      expect([hidden.status, hidden.body]).toEqual([missing.status, notFound])
    }
    for (const [who, view] of [[w.finder, 'owner'], [w.staff, 'staff'], [w.admin, 'admin']] as const) {
      expect((await w.get(`/items/${ref}`, who)).body).toMatchObject({ view })
    }
    expect((await w.get(`/items?campus=${w.campus}`, w.finder)).body).toEqual({ items: [], nextCursor: null })
  })

  it('needs a signed-in person, a known desk, a location on its campus and a date that has come', async () => {
    const w = await world(app)
    const anonymous = await w.api.post('/api/items/found').send(w.foundReport())
    expect(anonymous.status).toBe(401)

    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
    for (const [changes, field] of [
      [{ desk: '0'.repeat(24) }, 'desk'],
      [{ desk: 'nonsense' }, 'desk'],
      [{ location: 'the moon' }, 'location'],
      [{ date: tomorrow }, 'date'],
      [{ date: '2026-02-30' }, 'date'],
      [{ title: '  ' }, 'title'],
    ] as const) {
      const res = await w.post('/items/found', w.finder, w.foundReport(changes))
      expect(res.status).toBe(400)
      expect(Object.keys((res.body as { error: { fields: object } }).error.fields)).toEqual([field])
    }
  })

  it('ignores fields that only the server may set', async () => {
    const w = await world(app)

    const ref = await w.reported({ status: 'at_desk', reporter: w.owner.id, privateMarks: 'mine', ref: 'LF-1' })

    const stored = await Item.findOne({ ref })
    expect(stored).toMatchObject({ status: 'reported', privateMarks: '' })
    expect(stored!.reporter!.toString()).toBe(w.finder.id)
  })
})

describe('reporting a lost item', () => {
  it.each(categoryKeys)('asks for at least the minimum reward for %s', async (category) => {
    const w = await world(app)
    const { minReward } = categories[category]

    const low = await w.post('/items/lost', w.owner, w.lostReport({ category, reward: minReward - 1 }))
    const enough = await w.post('/items/lost', w.owner, w.lostReport({ category, reward: minReward }))
    const fraction = await w.post('/items/lost', w.owner, w.lostReport({ category, reward: minReward + 0.5 }))

    expect(low.body).toEqual({ error: { code: 'REWARD_TOO_LOW', fields: { reward: 'too_small' } } })
    expect(enough.status).toBe(201)
    expect(enough.body).toMatchObject({ status: 'searching', reward: minReward })
    expect(fraction.status).toBe(400)
  })
})

describe('changing a report', () => {
  it('lets only the reporter edit, and a finder only before hand-in', async () => {
    const w = await world(app)
    const ref = await w.reported()
    const edit = (who: typeof w.owner, body: object) => w.api.patch(`/api/items/${ref}`).set(who.auth).send(body)

    expect((await edit(w.owner, { title: 'Taken' })).body).toEqual(notFound)
    expect((await edit(w.staff, { title: 'Taken' })).status).toBe(403)
    expect((await edit(w.finder, { title: 'Blue bag', status: 'at_desk' })).body).toMatchObject({
      title: 'Blue bag',
      status: 'reported',
      location: 'cafeteria',
    })

    await w.post(`/desk/items/${ref}/check-in`, w.staff, { privateMarks: 'mark' })
    expect((await edit(w.finder, { title: 'Too late' })).body).toEqual({
      error: { code: 'INVALID_STATE', fields: {} },
    })
  })

  it('checks an edited lost report by the same rules, and only while nobody claims with it', async () => {
    const w = await world(app)
    const ref = await w.lost()
    const edit = (body: object) => w.api.patch(`/api/items/${ref}`).set(w.owner.auth).send(body)

    const low = await edit({ reward: categories.electronics.minReward - 1 })
    expect(low.body).toMatchObject({ error: { code: 'REWARD_TOO_LOW' } })
    expect((await edit({ title: 'Grey bag' })).body).toMatchObject({
      title: 'Grey bag',
      details: { marks: 'a torn strap' },
    })

    const item = await w.listed()
    expect((await w.post(`/items/${item}/claims`, w.owner, { lostRef: ref })).status).toBe(201)
    expect((await edit({ title: 'New words' })).status).toBe(409)
    expect((await w.post(`/items/${ref}/close`, w.owner)).status).toBe(409)
  })

  it('lets a finder withdraw before hand-in, and nobody else', async () => {
    const w = await world(app)
    const ref = await w.reported()

    expect((await w.post(`/items/${ref}/withdraw`, w.owner)).status).toBe(404)
    expect((await w.post(`/items/${ref}/withdraw`, w.admin)).status).toBe(403)
    expect((await w.post(`/items/${ref}/close`, w.finder)).status).toBe(409)
    expect((await w.post(`/items/${ref}/withdraw`, w.finder)).body).toMatchObject({ status: 'withdrawn' })
    expect((await w.post(`/items/${ref}/withdraw`, w.finder)).status).toBe(409)

    const late = await w.listed()
    expect((await w.post(`/items/${late}/withdraw`, w.finder)).status).toBe(409)
  })

  it('lets an owner close a lost report that no claim uses', async () => {
    const w = await world(app)
    const ref = await w.lost()

    expect((await w.post(`/items/${ref}/close`, w.finder)).status).toBe(403)
    expect((await w.post(`/items/${ref}/withdraw`, w.owner)).status).toBe(409)
    expect((await w.post(`/items/${ref}/close`, w.owner)).body).toMatchObject({ status: 'closed' })
    expect((await w.get(`/items/${ref}`)).status).toBe(404)
  })

  it('lists a person their own reports only', async () => {
    const w = await world(app)
    const found = await w.reported()
    await w.lost()

    const res = await w.get('/me/items', w.finder)

    expect(res.body).toMatchObject({ items: [{ ref: found }], nextCursor: null })
    expect((res.body as { items: unknown[] }).items).toHaveLength(1)
  })
})
