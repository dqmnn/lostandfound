import { describe, expect, it } from 'vitest'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Item } from '../src/models/Item.ts'
import { Notification } from '../src/models/Notification.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, world } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })
const hardship = { waiver: { reason: 'hardship', note: 'No income this month' } }
const nothing = { amount: 0, finderShare: 0, deskShare: 0 }

useTestDatabase()

describe('a waiver', () => {
  it('can be asked for, and skips payment with the reason on record', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const lost = await w.lost()
    const made = await w.post(`/items/${ref}/claims`, w.owner, { lostRef: lost, ...hardship })
    const id = (made.body as { id: string }).id
    expect(made.body).toMatchObject({ waiverRequest: hardship.waiver, waiver: null })
    expect((await w.get(`/desk/items/${ref}/claims`, w.staff)).body).toMatchObject({
      items: [{ waiverRequest: hardship.waiver }],
    })

    const res = await w.post(`/desk/claims/${id}/approve`, w.staff, hardship)

    expect(res.body).toMatchObject({ status: 'paid', payment: { status: 'escrowed', ...nothing } })
    expect((await Item.findOne({ ref }))!.status).toBe('ready_for_pickup')
    expect(await AuditLog.countDocuments({ claim: id, action: 'reward_waived', reason: 'hardship' })).toBe(1)
    expect(await Notification.countDocuments({ user: w.finder.id, type: 'reward_waived' })).toBe(1)
    const given = await w.post('/desk/pickup', w.staff, { ref, code: await w.codeOf(id) })
    expect(given.status).toBe(200)
    expect((await Transaction.findOne({ claim: id }))!.status).toBe('released')
    expect(await Notification.countDocuments({ user: w.finder.id, type: 'reward_released' })).toBe(0)
  })

  it('can be given without being asked for, and refunded like a payment', async () => {
    const w = await world(app)
    const ref = await w.listed({ category: 'id_card' })
    const id = await w.claimed(ref, w.owner, { category: 'id_card' })

    const res = await w.post(`/desk/claims/${id}/approve`, w.staff, { waiver: { reason: 'id_card' } })

    expect(res.body).toMatchObject({ status: 'paid', payment: nothing })
    const refunded = await w.post(`/desk/claims/${id}/refund`, w.staff, { reason: 'Wrong card' })
    expect(refunded.status).toBe(200)
    expect((await Item.findOne({ ref }))!.status).toBe('at_desk')
  })

  it('needs one of the listed reasons, and ID card only fits an ID card', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const id = await w.claimed(ref)
    const approve = (body: object) => w.post(`/desk/claims/${id}/approve`, w.staff, body)

    expect((await approve({ waiver: { reason: 'friend' } })).status).toBe(400)
    expect((await approve({ waiver: {} })).status).toBe(400)
    expect((await approve({ waiver: { reason: 'id_card' } })).body).toEqual(code('WAIVER_NOT_ALLOWED'))
    const asked = await w.post(`/items/${ref}/claims`, await person(), {
      lostReport: { ...w.lostReport(), category: undefined },
      waiver: { reason: 'id_card' },
    })
    expect(asked.body).toEqual(code('WAIVER_NOT_ALLOWED'))
    expect((await Item.findOne({ ref }))!.status).toBe('at_desk')
  })

  it('is not for anyone who found or is claiming the item', async () => {
    const w = await world(app)
    const id = await w.claimed(await w.listed({}, w.admin))

    const res = await w.post(`/desk/claims/${id}/approve`, w.admin, hardship)

    expect(res.body).toEqual(code('CONFLICT_OF_INTEREST'))
  })
})

describe('a walk-in', () => {
  const body = async (w: Awaited<ReturnType<typeof world>>, who = w.staff) => ({
    ...w.foundReport(),
    privateMarks: 'initials inside',
    photoId: await w.photo(who),
  })

  it('is listed at once with no finder, records who logged it, and costs the desk share', async () => {
    const w = await world(app)

    const res = await w.post('/desk/walk-ins', w.staff, await body(w))

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ status: 'at_desk', walkIn: true, reporter: null })
    const ref = (res.body as { ref: string }).ref
    expect((await Item.findOne({ ref }))!.loggedBy!.toString()).toBe(w.staff.id)
    expect((await w.get(`/items/${ref}`)).body).toMatchObject({ walkIn: true })
    const id = await w.claimed(ref)
    const approved = await w.post(`/desk/claims/${id}/approve`, w.staff)
    expect(approved.body).toMatchObject({ payment: { amount: 100, finderShare: 0, deskShare: 100 } })
  })

  it('is logged by staff at their own desk, or by an admin', async () => {
    const w = await world(app)

    expect((await w.post('/desk/walk-ins', w.owner, await body(w))).status).toBe(403)
    expect((await w.post('/desk/walk-ins', w.otherStaff, await body(w, w.otherStaff))).body).toEqual(code('FORBIDDEN'))
    expect((await w.post('/desk/walk-ins', w.staff, w.foundReport())).status).toBe(400)
    expect((await w.post('/desk/walk-ins', w.admin, await body(w, w.admin))).status).toBe(201)
  })
})
