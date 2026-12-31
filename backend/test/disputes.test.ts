import { describe, expect, it } from 'vitest'
import { time } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { spyProvider } from './provider.ts'
import { person, world, type Person } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })
const reason = { reason: 'The bag is not mine after all' }
const days = (count: number) => new Date(Date.now() - count * 86_400_000)
const paymentOf = async (id: string) => (await Transaction.findOne({ claim: id }))!.status

useTestDatabase()

async function paid() {
  const provider = spyProvider()
  const w = await world(testApp({ payments: provider }))
  const claim = await w.paid()
  const dispute = (who: Person = w.owner) => w.post(`/claims/${claim.id}/dispute`, who, reason)
  const resolve = (resolution: string, who: Person = w.admin) =>
    w.post(`/admin/disputes/${claim.id}/resolve`, who, { resolution, note: 'Checked at the desk' })
  const give = () => w.post('/desk/pickup', w.staff, { ref: claim.ref, code: claim.code })
  return { w, provider, dispute, resolve, give, ...claim }
}

describe('a dispute', () => {
  it('is the owner’s to open, and blocks pickup, staff refunds and new codes', async () => {
    const { w, id, dispute, give } = await paid()

    for (const who of [w.finder, w.staff, w.admin]) expect((await dispute(who)).status).toBe(404)
    expect((await dispute()).body).toMatchObject({
      payment: { status: 'disputed' },
      dispute: { reason: reason.reason, resolution: null },
    })

    expect((await dispute()).body).toEqual(code('DISPUTE_OPEN'))
    expect((await give()).body).toEqual(code('DISPUTE_OPEN'))
    for (const action of ['refund', 'reissue-code']) {
      expect((await w.post(`/desk/claims/${id}/${action}`, w.staff, reason)).body).toEqual(code('DISPUTE_OPEN'))
    }
    expect((await w.get(`/claims/${id}/pickup`, w.owner)).body).toMatchObject({ disputed: true })
  })

  it('cannot be opened before paying or after collecting', async () => {
    const w = await world(app)
    const { id } = await w.approved()
    expect((await w.post(`/claims/${id}/dispute`, w.owner, reason)).body).toEqual(code('INVALID_STATE'))

    const done = await paid()
    await done.give()
    expect((await done.dispute()).body).toEqual(code('INVALID_STATE'))
  })

  it('refunded by an admin returns everything once and lists the item again', async () => {
    const { w, id, ref, provider, dispute, resolve } = await paid()
    await dispute()

    expect((await resolve('refund', w.staff)).status).toBe(403)
    const together = await Promise.all([resolve('refund'), resolve('refund')])
    const again = await resolve('refund')

    expect([...together, again].map((res) => res.status)).toEqual([200, 200, 200])
    expect(await paymentOf(id)).toBe('refunded')
    expect(provider.refunded.size).toBe(1)
    expect((await Item.findOne({ ref }))!.status).toBe('at_desk')
    expect((await Claim.findById(id))!.status).toBe('refunded')
    expect(await AuditLog.countDocuments({ claim: id, action: 'dispute_refunded' })).toBe(1)
  })

  it('dismissed lets pickup go on', async () => {
    const { id, dispute, resolve, give } = await paid()
    expect((await resolve('dismiss')).body).toEqual(code('INVALID_STATE'))
    await dispute()

    expect((await resolve('dismiss')).body).toEqual({ id, resolution: 'dismissed' })

    expect(await paymentOf(id)).toBe('escrowed')
    expect((await give()).status).toBe(200)
  })

  it('is not decided by an admin who claimed the item', async () => {
    const { w, ref, id, dispute, resolve } = await paid()
    await dispute()
    const item = (await Item.findOne({ ref }))!
    await Claim.create({ item: item._id, claimant: w.admin.id, lostItem: item._id, slot: 0, status: 'rejected' })

    expect((await resolve('refund')).body).toEqual(code('CONFLICT_OF_INTEREST'))
    expect(await paymentOf(id)).toBe('disputed')
  })

  it('and a hand-over at the same moment never both happen', async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { id, dispute, give } = await paid()

      const results = await Promise.all(attempt % 2 ? [dispute(), give()] : [give(), dispute()])

      expect(results.map((res) => res.status).sort()).toEqual([200, 409])
      const claim = (await Claim.findById(id))!
      expect([claim.status, await paymentOf(id)]).toEqual(
        claim.status === 'collected' ? ['collected', 'released'] : ['paid', 'disputed'],
      )
    }
  })
})

describe('moving an item', () => {
  it('passes it to the other desk, keeps the campus and is recorded', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const move = (who: Person, desk: string) => w.post(`/desk/items/${ref}/move`, who, { desk })

    expect((await move(w.owner, w.otherDeskId)).status).toBe(403)
    expect((await move(w.otherStaff, w.otherDeskId)).body).toEqual(code('FORBIDDEN'))
    expect((await move(w.staff, w.deskId)).status).toBe(400)
    expect((await move(w.staff, 'a'.repeat(24))).status).toBe(400)

    expect((await move(w.staff, w.otherDeskId)).body).toEqual({ ref, desk: w.otherDeskId })

    const item = (await Item.findOne({ ref }))!
    expect([item.desk!.toString(), item.campus]).toEqual([w.otherDeskId, w.campus])
    expect((await w.get(`/desk/items/${ref}/claims`, w.otherStaff)).status).toBe(200)
    expect((await w.get(`/desk/items/${ref}/claims`, w.staff)).status).toBe(403)
    const entry = await AuditLog.findOne({ item: item._id, action: 'item_moved' })
    expect([entry!.actor!.toString(), entry!.fromDesk!.toString()]).toEqual([w.staff.id, w.deskId])
  })

  it('is only for an item at a desk, and never by its finder', async () => {
    const w = await world(app)
    const { ref } = await w.approved()
    expect((await w.post(`/desk/items/${ref}/move`, w.staff, { desk: w.otherDeskId })).body).toEqual(
      code('INVALID_STATE'),
    )
    const own = await w.listed({}, w.staff)
    expect((await w.post(`/desk/items/${own}/move`, w.staff, { desk: w.otherDeskId })).body).toEqual(
      code('CONFLICT_OF_INTEREST'),
    )
  })
})

describe('disposal', () => {
  const old = (ref: string, age: number = time.disposalAfterDays) =>
    Item.updateOne({ ref }, { listedAt: days(age) })
  const why = { reason: 'Nobody came for it' }

  it('is for an admin, after long enough at the desk with no open claim', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const dispose = (who: Person = w.admin) => w.post(`/admin/items/${ref}/dispose`, who, why)
    const shelf = async () =>
      ((await w.get(`/desk/queue?view=disposal&desk=${w.deskId}`, w.admin)).body as { items: unknown[] }).items

    await old(ref, time.disposalAfterDays - 1)
    expect((await dispose()).body).toEqual(code('TOO_EARLY'))
    expect(await shelf()).toHaveLength(0)
    await old(ref)
    expect(await shelf()).toHaveLength(1)
    const id = await w.claimed(ref, await person())
    expect((await dispose()).body).toEqual(code('CLAIMS_OPEN'))
    expect(await shelf()).toHaveLength(0)
    await w.post(`/desk/claims/${id}/reject`, w.staff, why)
    expect((await dispose(w.staff)).status).toBe(403)

    expect((await dispose()).body).toEqual({ ref, status: 'disposed' })
    expect((await w.get(`/items/${ref}`)).status).toBe(404)
    expect(await Item.countDocuments({ ref })).toBe(1)
    expect((await dispose()).body).toEqual(code('INVALID_STATE'))
  })

  it('is not for an admin who found the item', async () => {
    const w = await world(app)
    const ref = await w.listed({}, w.admin)
    await old(ref)

    expect((await w.post(`/admin/items/${ref}/dispose`, w.admin, why)).body).toEqual(code('CONFLICT_OF_INTEREST'))
  })
})

describe('the pickup list', () => {
  it('flags what has waited too long, without changing any status', async () => {
    const { w, id } = await paid()
    const row = async () =>
      ((await w.get('/desk/queue?view=pickup', w.staff)).body as { items: { pickup: object }[] }).items[0]!.pickup

    expect(await row()).toMatchObject({ claimId: id, uncollected: false, disputed: false, locked: false })
    await Claim.updateOne({ _id: id }, { paidAt: days(time.collectionFlagDays) })

    expect(await row()).toMatchObject({ uncollected: true })
    expect((await Claim.findById(id))!.status).toBe('paid')
  })
})
