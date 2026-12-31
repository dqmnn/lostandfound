import { describe, expect, it } from 'vitest'
import { categories, money, time } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Notification } from '../src/models/Notification.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { splitReward } from '../src/services/money.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, today, world } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })
const reason = { reason: 'Marks do not match' }

useTestDatabase()

describe('check-in', () => {
  it('is for the item’s desk and admins only', async () => {
    const w = await world(app)
    const ref = await w.reported()
    const checkIn = (who: typeof w.owner) => w.checkIn(ref, who, 'mark')

    expect((await checkIn(w.owner)).body).toEqual(code('FORBIDDEN'))
    expect((await checkIn(w.finder)).body).toEqual(code('FORBIDDEN'))
    // Another desk is not even told that the item exists.
    expect((await checkIn(w.otherStaff)).body).toEqual(code('NOT_FOUND'))
    expect((await w.post(`/desk/items/${ref}/check-in`, w.staff, {})).status).toBe(400)

    const res = await checkIn(w.staff)
    expect(res.body).toMatchObject({ status: 'at_desk', view: 'staff', privateMarks: 'mark' })
    expect((await checkIn(w.staff)).body).toEqual(code('INVALID_STATE'))
    expect((await checkIn(w.otherStaff)).body).toEqual(code('FORBIDDEN'))
    expect(await AuditLog.countDocuments({ actor: w.staff.id, action: 'item_checked_in' })).toBe(1)
    expect(await Notification.countDocuments({ user: w.finder.id, type: 'item_checked_in' })).toBe(1)

    const second = await w.reported()
    expect((await w.checkIn(second, w.admin)).status).toBe(200)
  })

  it('refuses staff and admins who found the item', async () => {
    const w = await world(app)

    for (const who of [w.staff, w.admin]) {
      const ref = await w.reported({}, who)
      const res = await w.checkIn(ref, who)
      expect(res.body).toEqual(code('CONFLICT_OF_INTEREST'))
    }
  })

  it('refuses a report that has expired', async () => {
    const w = await world(app)
    const ref = await w.reported()
    await Item.updateOne({ ref }, { expiresAt: new Date(Date.now() - 1000) })

    const res = await w.checkIn(ref)

    expect(res.body).toEqual(code('REPORT_EXPIRED'))
    expect((await w.get('/desk/queue', w.staff)).body).toMatchObject({ items: [] })
  })
})

describe('approving', () => {
  it('reserves the item and works out the payment', async () => {
    const w = await world(app)
    const ref = await w.listed()
    // A reward that does not divide evenly.
    const reward = categories.electronics.minReward + 1
    const id = await w.claimed(ref, w.owner, { reward })

    const res = await w.post(`/desk/claims/${id}/approve`, w.staff)

    const finderShare = Math.floor((reward * money.finderSharePercent) / 100)
    const payment = { status: 'awaiting_payment', amount: reward, finderShare, deskShare: reward - finderShare }
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'approved', payment })
    const hours = (Date.parse((res.body as { expiresAt: string }).expiresAt) - Date.now()) / 3_600_000
    expect(hours).toBeCloseTo(time.approvalExpiryHours, 1)
    expect((await Item.findOne({ ref }))!.status).toBe('reserved')
    const stored = await Transaction.findOne({ claim: id })
    expect([stored!.payer.toString(), stored!.finder!.toString()]).toEqual([w.owner.id, w.finder.id])
    expect(await AuditLog.countDocuments({ claim: id, action: 'claim_approved' })).toBe(1)
    expect(await Notification.countDocuments({ user: w.owner.id, type: 'claim_approved' })).toBe(1)
    expect((await w.get('/me/claims', w.owner)).body).toMatchObject({
      items: [{ status: 'approved', payment: { status: 'awaiting_payment', amount: reward } }],
    })
  })

  it('asks only the desk share when the finder has no account', async () => {
    const reward = categories.electronics.minReward
    const deskShare = reward - Math.floor((reward * money.finderSharePercent) / 100)

    expect(splitReward(reward, false)).toEqual({ amount: deskShare, finderShare: 0, deskShare })

    const w = await world(app)
    const ref = await w.listed()
    await Item.updateOne({ ref }, { reporter: null })
    const id = await w.claimed(ref)
    const res = await w.post(`/desk/claims/${id}/approve`, w.staff)
    expect(res.body).toMatchObject({ payment: { amount: deskShare, finderShare: 0 } })
    expect((await Transaction.findOne({ claim: id }))!.finder).toBeNull()
  })

  it('is for the item’s desk and admins only', async () => {
    const w = await world(app)
    const id = await w.claimed(await w.listed())

    for (const action of ['approve', 'reject']) {
      const act = (who: typeof w.owner) => w.post(`/desk/claims/${id}/${action}`, who, reason)
      expect((await act(w.owner)).status).toBe(403)
      expect((await act(w.finder)).status).toBe(403)
      expect((await act(w.otherStaff)).body).toEqual(code('NOT_FOUND'))
    }
    expect((await w.post(`/desk/claims/${id}/approve`, w.admin)).status).toBe(200)
  })

  it('is refused to anyone who found the item or is claiming it, admins included', async () => {
    const w = await world(app)

    for (const who of [w.staff, w.admin]) {
      const found = await w.listed({}, who)
      const theirs = await w.claimed(found, await person())
      const ref = await w.listed()
      const own = await w.claimed(ref, who)
      const rival = await w.claimed(ref, await person())

      for (const id of [theirs, own, rival]) {
        for (const action of ['approve', 'reject']) {
          const res = await w.post(`/desk/claims/${id}/${action}`, who, reason)
          expect(res.body).toEqual(code('CONFLICT_OF_INTEREST'))
        }
      }
      expect((await w.get(`/desk/items/${ref}/claims`, who)).body).toEqual(code('CONFLICT_OF_INTEREST'))
      expect((await w.get(`/desk/items/${found}/claims`, who)).status).toBe(403)
    }
  })

  it('holds the other claims, and lets only one of two staff win', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const first = await w.claimed(ref)
    const second = await w.claimed(ref, await person())

    const results = await Promise.all([
      w.post(`/desk/claims/${first}/approve`, w.staff),
      w.post(`/desk/claims/${second}/approve`, w.admin),
    ])

    expect(results.map((res) => res.status).sort()).toEqual([200, 409])
    expect(results.find((res) => res.status === 409)!.body).toEqual(code('ITEM_NOT_AVAILABLE'))
    const statuses = (await Claim.find({ _id: { $in: [first, second] } })).map((claim) => claim.status)
    expect(statuses.sort()).toEqual(['approved', 'pending'])
    expect(await Transaction.countDocuments({ claim: { $in: [first, second] } })).toBe(1)
  })

  it('never leaves a new claim on an item approved at the same moment', async () => {
    const w = await world(app)

    for (let attempt = 0; attempt < 5; attempt++) {
      const ref = await w.listed()
      const first = await w.claimed(ref, await person())
      const late = await person()

      const [approval, claim] = await Promise.all([
        w.post(`/desk/claims/${first}/approve`, w.staff),
        w.claim(ref, late),
      ])

      expect(approval.status).toBe(200)
      // Either the claim got in first and is held, or it was refused.
      const approved = await Claim.findById(first)
      const held = await Claim.findOne({ claimant: late.id })
      if (claim.status === 201) expect(held!.createdAt <= approved!.decidedAt!).toBe(true)
      else expect(held).toBeNull()
    }
  })
})

describe('rejecting', () => {
  it('records the reason, tells the claimant and returns the lost report to the search', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const lost = await w.lost()
    const made = await w.post(`/items/${ref}/claims`, w.owner, { lostRef: lost })
    const id = (made.body as { id: string }).id

    expect((await w.post(`/desk/claims/${id}/reject`, w.staff, {})).status).toBe(400)
    const res = await w.post(`/desk/claims/${id}/reject`, w.staff, reason)

    expect(res.body).toEqual({ id, status: 'rejected', rejectReason: reason.reason })
    expect((await Item.findOne({ ref: lost }))!.status).toBe('searching')
    expect((await Item.findOne({ ref }))!.status).toBe('at_desk')
    expect(await Notification.countDocuments({ user: w.owner.id, type: 'claim_rejected' })).toBe(1)
    for (const action of ['approve', 'reject']) {
      expect((await w.post(`/desk/claims/${id}/${action}`, w.staff, reason)).body).toEqual(code('INVALID_STATE'))
    }
  })
})

describe('the desk views', () => {
  it('queues each desk’s own work', async () => {
    const w = await world(app)
    const incoming = await w.reported()
    const claimed = await w.listed()
    await w.listed()
    await w.claimed(claimed)

    expect((await w.get('/desk/queue', w.staff)).body).toMatchObject({ items: [{ ref: incoming }] })
    expect((await w.get('/desk/queue?view=claims', w.staff)).body).toMatchObject({ items: [{ ref: claimed }] })
    for (const view of ['incoming', 'claims']) {
      expect((await w.get(`/desk/queue?view=${view}`, w.otherStaff)).body).toMatchObject({ items: [] })
      // Staff cannot ask for another desk.
      const asked = await w.get(`/desk/queue?view=${view}&desk=${w.deskId}`, w.otherStaff)
      expect(asked.body).toMatchObject({ items: [] })
    }
    expect((await w.get(`/desk/queue?desk=${w.deskId}`, w.admin)).body).toMatchObject({
      items: [{ ref: incoming }],
    })
    expect((await w.get('/desk/queue', w.owner)).status).toBe(403)
    expect((await w.get('/desk/queue', await person('staff'))).status).toBe(403)
  })

  it('counts the claims waiting on each queued item, for the desk only', async () => {
    const w = await world(app)
    const ref = await w.listed({ category: 'electronics' })
    await w.claimed(ref)
    const second = await person()
    const lost = await w.lost(second)
    await w.post(`/items/${ref}/claims`, second, { lostRef: lost, waiver: { reason: 'hardship' } })

    const rows = async () => (await w.get('/desk/queue?view=claims', w.staff)).body as { items: object[] }
    expect((await rows()).items).toMatchObject([{ claims: { count: 2, waiverAsked: true } }])
    // A member of staff who claimed it learns nothing about the others.
    await w.claimed(ref, w.staff)
    expect((await rows()).items).toMatchObject([{ view: 'public', claims: null, pickup: null }])
  })

  it('says when an approval ends', async () => {
    const w = await world(app)
    const { ref } = await w.approved()

    const [claim] = ((await w.get(`/desk/items/${ref}/claims`, w.staff)).body as { items: { expiresAt: string }[] }).items
    expect(Date.parse(claim!.expiresAt)).toBeGreaterThan(Date.now())
  })

  it.each([
    ['edited after listing', 'after', { details: { marks: 'copied from the listing' } }, true],
    ['edited before listing', 'before', { title: 'Grey bag' }, false],
    ['given a new reward only', 'after', { reward: categories.electronics.minReward + 1 }, false],
    [
      'saved with the same values',
      'after',
      { title: ' My bag ', location: 'cafeteria', date: today(), details: { marks: 'a torn strap' } },
      false,
    ],
  ] as const)('says whether an early report was %s', async (_case, when, changes, expected) => {
    const w = await world(app)
    const lost = await w.lost()
    const edit = () => w.api.patch(`/api/items/${lost}`).set(w.owner.auth).send(changes)

    if (when === 'before') expect((await edit()).status).toBe(200)
    const ref = await w.listed()
    if (when === 'after') expect((await edit()).status).toBe(200)
    await w.post(`/items/${ref}/claims`, w.owner, { lostRef: lost })

    expect((await w.get(`/desk/items/${ref}/claims`, w.staff)).body).toMatchObject({
      items: [{ reportedBeforeListing: true, editedAfterListing: expected }],
    })
  })

  it('says when the claimant works at the desk and could have read its notes', async () => {
    const w = await world(app)
    const ref = await w.listed()
    await w.claimed(ref)
    await w.claimed(ref, w.otherStaff)
    await w.claimed(ref, w.staff)

    // Newest first.
    expect((await w.get(`/desk/items/${ref}/claims`, w.admin)).body).toMatchObject({
      items: [{ claimantWorksHere: true }, { claimantWorksHere: false }, { claimantWorksHere: false }],
    })
  })

  it('shows claims with the timing fact, names to staff and contact details to admins', async () => {
    const w = await world(app)
    const early = await w.lost()
    const ref = await w.listed()
    await w.post(`/items/${ref}/claims`, w.owner, { lostRef: early })
    const late = await person()
    await w.claimed(ref, late)

    const asStaff = await w.get(`/desk/items/${ref}/claims`, w.staff)

    expect(asStaff.body).toMatchObject({
      items: [
        { claimant: { name: late.name }, reportedBeforeListing: false },
        { claimant: { name: w.owner.name }, reportedBeforeListing: true },
      ],
    })
    expect(asStaff.text).not.toContain(w.owner.email)
    expect(asStaff.text).not.toContain(w.owner.phone)
    const asAdmin = await w.get(`/desk/items/${ref}/claims`, w.admin)
    expect(asAdmin.text).toContain(w.owner.email)
    expect(asAdmin.text).toContain(w.owner.phone)
    expect((await w.get(`/desk/items/${ref}/claims`, w.otherStaff)).status).toBe(403)
    expect((await w.get(`/desk/items/${ref}/claims`, w.owner)).status).toBe(403)
  })
})
