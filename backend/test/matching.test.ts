import { describe, expect, it } from 'vitest'
import { matching } from '../src/config/rules.ts'
import { Notification } from '../src/models/Notification.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, today, world } from './world.ts'

const app = testApp()

useTestDatabase()

type World = Awaited<ReturnType<typeof world>>
interface Matches {
  items: { lost: { ref: string }; matches: { ref: string }[] }[]
}

const matched = async (w: World) =>
  ((await w.get('/me/matches', w.owner)).body as Matches).items.flatMap((row) => row.matches.map((m) => m.ref))

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

describe('matching', () => {
  it('suggests listed items only, and tells the owner at check-in', async () => {
    const w = await world(app)
    const lost = await w.lost()
    const ref = await w.reported()
    expect(await matched(w)).toEqual([])
    expect(await Notification.countDocuments({ user: w.owner.id })).toBe(0)

    await w.checkIn(ref)

    const res = await w.get('/me/matches', w.owner)
    expect(res.body).toMatchObject({ items: [{ lost: { ref: lost }, matches: [{ ref, status: 'at_desk' }] }] })
    for (const value of ['privateMarks', 'exactSpot":"', w.finder.name]) {
      expect(JSON.stringify((res.body as Matches).items[0]!.matches)).not.toContain(value)
    }
    expect(await Notification.countDocuments({ user: w.owner.id, type: 'match_found' })).toBe(1)
    expect((await matched({ ...w, owner: await person() }))).toEqual([])
    expect((await w.get('/me/matches')).status).toBe(401)
  })

  it('needs the same category, and a score from place, date and words', async () => {
    const w = await world(app)
    await w.lost(w.owner, { title: 'Blue Lenovo charger', date: daysAgo(20), location: 'cafeteria' })
    const find = (changes: object) => w.listed({ title: 'Thing', location: 'parking_lot', date: daysAgo(12), ...changes })

    // Same campus alone is under the threshold.
    await find({})
    await find({ location: 'cafeteria', category: 'books' })
    // Found before it was lost, or far too long after.
    await find({ location: 'cafeteria', date: daysAgo(20 + matching.daysBefore + 1) })
    expect(await matched(w)).toEqual([])

    const byWords = await find({ title: 'Lenovo charger, blue' })
    const byPlace = await find({ location: 'cafeteria', date: daysAgo(19) })
    expect(await matched(w)).toEqual([byPlace, byWords])
  })

  it('never uses the title of an ID card', async () => {
    const w = await world(app)
    await w.lost(w.owner, { category: 'id_card', title: 'Wanjiru Kamau card', date: daysAgo(20), location: 'cafeteria' })
    await w.listed({ category: 'id_card', title: 'Wanjiru Kamau card', location: 'parking_lot', date: daysAgo(12) })

    expect(await matched(w)).toEqual([])
  })

  it('leaves out what the person found or has claimed', async () => {
    const w = await world(app)
    const lost = await w.lost()
    await w.listed({}, w.owner)
    const ref = await w.listed()
    expect(await matched(w)).toEqual([ref])

    const rival = await person()
    await w.claimed(ref, rival)
    expect(await matched(w)).toEqual([ref])
    await w.post(`/items/${ref}/claims`, w.owner, { lostRef: lost })
    expect(await matched(w)).toEqual([])
  })
})

describe('notifications', () => {
  it('are each person’s own, and can be marked as read', async () => {
    const w = await world(app)
    await w.listed()
    await w.listed({ date: today() })
    const list = async (who = w.finder) =>
      (await w.get('/me/notifications', who)).body as { items: { id: string; read: boolean }[]; unread: number }

    const before = await list()
    expect(before).toMatchObject({ unread: 2, items: [{ type: 'item_checked_in' }, { type: 'item_checked_in' }] })
    expect((await list(w.owner)).items).toEqual([])

    const [first] = before.items
    await w.post('/me/notifications/read', w.owner, { ids: [first!.id] })
    expect((await list()).unread).toBe(2)
    expect((await w.post('/me/notifications/read', w.finder, { ids: [first!.id] })).body).toEqual({ unread: 1 })
    expect((await w.post('/me/notifications/read', w.finder)).body).toEqual({ unread: 0 })
  })
})

describe('the audit log', () => {
  it('records who did what and why, for admins only, without private details', async () => {
    const w = await world(app)
    const { id, ref, code } = await w.paid()
    await w.post(`/desk/claims/${id}/refund`, w.staff, { reason: 'Wrong item at the counter' })

    for (const who of [w.owner, w.staff]) expect((await w.get('/admin/audit', who)).status).toBe(403)
    const res = await w.get('/admin/audit', w.admin)

    const entries = (res.body as { items: { ref: string; action: string }[] }).items.filter((e) => e.ref === ref)
    expect(entries[0]).toMatchObject({
      action: 'claim_refunded',
      actor: { id: w.staff.id, name: w.staff.name },
      claimId: id,
      reason: 'Wrong item at the counter',
    })
    for (const value of [code, 'scratch near the zip', 'a torn strap', w.owner.email, w.owner.phone]) {
      expect(res.text).not.toContain(value)
    }
  })
})
