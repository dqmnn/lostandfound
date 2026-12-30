import { describe, expect, it } from 'vitest'
import { categories, claims, rateLimits } from '../src/config/rules.ts'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Notification } from '../src/models/Notification.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, world } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })
const statusOf = async (ref: string) => (await Item.findOne({ ref }))!.status

useTestDatabase()

const listedItems = async (w: Awaited<ReturnType<typeof world>>, count: number) => {
  const refs: string[] = []
  for (let n = 0; n < count; n++) refs.push(await w.listed())
  return refs
}

describe('claiming an item', () => {
  it('writes the lost report inside the claim and tells the desk', async () => {
    const w = await world(app)
    const ref = await w.listed()

    const res = await w.claim(ref)

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ status: 'pending', item: { ref, status: 'at_desk' }, payment: null })
    expect(await statusOf((res.body as { lostRef: string }).lostRef)).toBe('matched')
    expect(await Notification.countDocuments({ user: w.staff.id, type: 'claim_received' })).toBe(1)
    expect(await Notification.countDocuments({ user: w.otherStaff.id })).toBe(0)
    expect((await w.get('/me/claims', w.owner)).body).toMatchObject({ items: [{ status: 'pending' }] })
  })

  it('accepts one of the person’s own lost reports of the same category, once', async () => {
    const w = await world(app)
    const [first, second] = await listedItems(w, 2)
    const lost = await w.lost()
    const books = await w.lost(w.owner, { category: 'books' })
    const someoneElses = await w.lost(w.finder)
    const link = (item: string, lostRef: string) => w.post(`/items/${item}/claims`, w.owner, { lostRef })

    expect((await link(first!, someoneElses)).body).toEqual(code('LOST_REPORT_UNAVAILABLE'))
    expect((await link(first!, books)).body).toEqual(code('CATEGORY_MISMATCH'))
    expect(await statusOf(books)).toBe('searching')

    expect((await link(first!, lost)).status).toBe(201)
    expect(await statusOf(lost)).toBe('matched')
    expect((await link(second!, lost)).body).toEqual(code('LOST_REPORT_UNAVAILABLE'))
  })

  it('refuses a bad claim body and a reward below the minimum', async () => {
    const w = await world(app)
    const ref = await w.listed()

    for (const body of [{}, { lostRef: { $ne: null } }, { lostRef: 'LF-1', lostReport: w.lostReport() }]) {
      expect((await w.post(`/items/${ref}/claims`, w.owner, body)).status).toBe(400)
    }
    const low = await w.claim(ref, w.owner, { reward: categories.electronics.minReward - 1 })
    expect(low.body).toMatchObject({ error: { code: 'REWARD_TOO_LOW' } })
  })

  it('refuses the finder, hidden items and reserved items', async () => {
    const w = await world(app)
    const hidden = await w.reported()
    const ref = await w.listed()

    expect((await w.claim(ref, w.finder)).body).toEqual(code('CANNOT_CLAIM_OWN'))
    expect((await w.claim(hidden)).body).toEqual(code('NOT_FOUND'))
    expect((await w.claim('LF-999999')).body).toEqual(code('NOT_FOUND'))
    expect((await w.api.post(`/api/items/${ref}/claims`).send({})).status).toBe(401)

    const id = await w.claimed(ref)
    await w.post(`/desk/claims/${id}/approve`, w.staff)
    // Reserved items are no longer public.
    expect((await w.claim(ref, await person())).body).toEqual(code('NOT_FOUND'))
    expect((await w.claim(ref, w.admin)).body).toEqual(code('ITEM_NOT_AVAILABLE'))
  })

  it('allows one claim per item, again after withdrawal or expiry, never after rejection or refund', async () => {
    const w = await world(app)
    const ref = await w.listed()

    const first = await w.claimed(ref)
    expect((await w.claim(ref)).body).toEqual(code('ALREADY_CLAIMED'))

    expect((await w.post(`/claims/${first}/withdraw`, w.owner)).body).toMatchObject({ status: 'withdrawn' })
    const second = await w.claimed(ref)

    // Only the claim's status matters here; expiry and refunds are tested with their own routes.
    await Claim.updateOne({ _id: second }, { status: 'expired' })
    const third = await w.claimed(ref)

    await Claim.updateOne({ _id: third }, { status: 'refunded' })
    expect((await w.claim(ref)).body).toEqual(code('ALREADY_CLAIMED'))

    await Claim.updateOne({ _id: third }, { status: 'pending' })
    await w.post(`/desk/claims/${third}/reject`, w.staff, { reason: 'Marks do not match' })
    expect((await w.claim(ref)).body).toEqual(code('CLAIM_REJECTED'))
  })

  it('holds a person to the limit on open claims', async () => {
    const w = await world(app)
    const refs = await listedItems(w, claims.maxOpenPerPerson + 1)
    const extra = refs.pop()!
    const ids: string[] = []
    for (const ref of refs) ids.push(await w.claimed(ref))

    expect((await w.claim(extra)).body).toEqual(code('CLAIM_LIMIT'))
    expect(await Item.countDocuments({ reporter: w.owner.id })).toBe(claims.maxOpenPerPerson)

    await w.post(`/claims/${ids[0]}/withdraw`, w.owner)
    expect((await w.claim(extra)).status).toBe(201)
  })

  it('keeps to the limit when one person sends several claims at once', async () => {
    const w = await world(app)
    const refs = await listedItems(w, claims.maxOpenPerPerson + 3)

    const results = await Promise.all(refs.map((ref) => w.claim(ref)))

    const made = results.filter((res) => res.status === 201)
    const refused = results.filter((res) => res.status !== 201)
    expect(made).toHaveLength(claims.maxOpenPerPerson)
    for (const res of refused) expect(res.body).toEqual(code('CLAIM_LIMIT'))
    expect(await Claim.countDocuments({ claimant: w.owner.id })).toBe(claims.maxOpenPerPerson)
    // The refused claims left no lost reports behind.
    expect(await Item.countDocuments({ reporter: w.owner.id })).toBe(claims.maxOpenPerPerson)
  })

  it('makes one claim when the same one is sent several times at once', async () => {
    const w = await world(app)
    const ref = await w.listed()

    const results = await Promise.all([1, 2, 3, 4].map(() => w.claim(ref)))

    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409, 409])
    expect(await Claim.countDocuments({ claimant: w.owner.id })).toBe(1)
  })

  it('limits how often one person can try', async () => {
    const w = await world(testApp())
    const tries: number[] = []
    for (let n = 0; n <= rateLimits.claim.limit; n++) {
      tries.push((await w.post('/items/LF-999999/claims', w.owner, { lostRef: 'LF-1' })).status)
    }

    expect(tries).toEqual([...Array<number>(rateLimits.claim.limit).fill(404), 429])
    expect((await w.post('/items/LF-999999/claims', w.finder, { lostRef: 'LF-1' })).status).toBe(404)
  })
})

describe('withdrawing a claim', () => {
  it('is for the claimant only, and frees an approved item', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const id = await w.claimed(ref)

    for (const who of [w.finder, w.staff, w.admin]) {
      expect((await w.post(`/claims/${id}/withdraw`, who)).status).toBe(404)
    }
    expect((await w.post('/claims/nonsense/withdraw', w.owner)).status).toBe(404)

    await w.post(`/desk/claims/${id}/approve`, w.staff)
    const res = await w.post(`/claims/${id}/withdraw`, w.owner)

    expect(res.body).toMatchObject({ status: 'withdrawn' })
    expect(await statusOf(ref)).toBe('at_desk')
    expect(await statusOf((res.body as { lostRef: string }).lostRef)).toBe('searching')
    expect((await Transaction.findOne({ claim: id }))!.status).toBe('cancelled')
    expect((await w.post(`/claims/${id}/withdraw`, w.owner)).body).toEqual(code('INVALID_STATE'))
  })

  it('is not possible once paid', async () => {
    const w = await world(app)
    const id = await w.claimed(await w.listed())
    await Claim.updateOne({ _id: id }, { status: 'paid' })

    expect((await w.post(`/claims/${id}/withdraw`, w.owner)).body).toEqual(code('INVALID_STATE'))
  })
})
