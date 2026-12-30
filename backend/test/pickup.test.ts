import { describe, expect, it } from 'vitest'
import { pickup, rateLimits } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Notification } from '../src/models/Notification.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { spyProvider } from './provider.ts'
import { person, world, type Person } from './world.ts'

const app = testApp()
const code = (value: string) => ({ error: { code: value, fields: {} } })
const wrongFor = (right: string) => (right.startsWith('0') ? '1' : '0') + right.slice(1)

useTestDatabase()

async function ready(on = app) {
  const w = await world(on)
  const claim = await w.paid()
  const give = (given: string, who: Person = w.staff) =>
    w.post('/desk/pickup', who, { ref: claim.ref, code: given })
  return { w, ...claim, give }
}

describe('the pickup code', () => {
  it('is digits of the right length, and only the claimant ever sees it', async () => {
    const { w, ref, id, code: secret } = await ready()

    expect(secret).toMatch(new RegExp(`^\\d{${pickup.codeDigits}}$`))
    for (const who of [w.finder, w.staff, w.admin]) {
      expect((await w.get(`/claims/${id}/pickup`, who)).status).toBe(404)
    }
    for (const [path, who] of [
      [`/items/${ref}`, w.staff],
      [`/items/${ref}`, w.admin],
      [`/desk/items/${ref}/claims`, w.staff],
      [`/desk/items/${ref}/claims`, w.admin],
      ['/me/claims', w.owner],
    ] as const) {
      expect((await w.get(path, who)).text, path).not.toContain(secret)
    }
    const written = JSON.stringify([
      await AuditLog.find({ claim: id }).lean(),
      await Notification.find({ claim: id }).lean(),
      await Claim.findById(id).lean(),
    ])
    expect(written).not.toContain(secret)
  })

  it('hands the item over once, pays it out and turns down the held claims', async () => {
    const provider = spyProvider()
    const w = await world(testApp({ payments: provider }))
    const ref = await w.listed()
    const rival = await person()
    const id = await w.claimed(ref)
    const held = await w.claimed(ref, rival)
    await w.post(`/desk/claims/${id}/approve`, w.staff)
    await w.post(`/claims/${id}/pay`, w.owner)
    const given = { ref, code: await w.codeOf(id) }

    const res = await w.post('/desk/pickup', w.staff, given)

    expect(res.body).toEqual({ ref, claimId: id, status: 'returned' })
    expect((await Item.findOne({ ref }))!.status).toBe('returned')
    const claim = (await Claim.findById(id))!
    expect(claim.status).toBe('collected')
    expect((await Item.findById(claim.lostItem))!.status).toBe('returned')
    expect((await Transaction.findOne({ claim: id }))!.status).toBe('released')
    expect([...provider.released]).toEqual([id])
    const other = (await Claim.findById(held))!
    expect([other.status, other.rejectCode]).toEqual(['rejected', 'returned_to_other'])
    expect((await Item.findById(other.lostItem))!.status).toBe('searching')
    expect(await Notification.countDocuments({ user: rival.id, type: 'claim_rejected' })).toBe(1)
    expect(await Notification.countDocuments({ user: w.finder.id, type: 'reward_released' })).toBe(1)
    // After collection it is final.
    for (const [path, who] of [
      [`/desk/claims/${id}/refund`, w.staff],
      [`/desk/claims/${id}/reissue-code`, w.staff],
      [`/claims/${id}/withdraw`, w.owner],
      [`/claims/${id}/pay`, w.owner],
      ['/desk/pickup', w.staff],
    ] as const) {
      const after = await w.post(path, who, { ...given, reason: 'Changed my mind' })
      expect(after.body, path).toEqual(code('INVALID_STATE'))
    }
  })

  it('hands over once when the code is sent twice at once', async () => {
    const { w, id, code: right, give } = await ready()

    const results = await Promise.all([give(right), give(right, w.admin)])

    expect(results.map((res) => res.status).sort()).toEqual([200, 409])
    expect(await AuditLog.countDocuments({ claim: id, action: 'item_returned' })).toBe(1)
  })

  it('locks after too many wrong tries, and staff can issue a new one', async () => {
    const { w, id, code: right, give } = await ready()
    const wrong = wrongFor(right)

    for (let left = pickup.maxTries - 1; left > 0; left--) {
      expect((await give(wrong)).body).toEqual({ error: { code: 'WRONG_CODE', fields: { triesLeft: String(left) } } })
    }
    expect((await give(wrong)).body).toEqual(code('CODE_LOCKED'))
    expect((await give(right)).body).toEqual(code('CODE_LOCKED'))
    expect((await w.get(`/claims/${id}/pickup`, w.owner)).body).toMatchObject({ locked: true, triesLeft: 0 })

    const res = await w.post(`/desk/claims/${id}/reissue-code`, w.staff)

    const fresh = await w.codeOf(id)
    expect(res.body).toEqual({ id, status: 'paid' })
    expect(res.text).not.toContain(fresh)
    expect((await w.get(`/claims/${id}/pickup`, w.owner)).body).toMatchObject({
      locked: false,
      triesLeft: pickup.maxTries,
    })
    expect((await give(fresh)).status).toBe(200)
  })

  it('counts every one of many wrong guesses sent at once', async () => {
    const { id, code: right, give } = await ready()

    const results = await Promise.all(Array.from({ length: pickup.maxTries * 2 }, () => give(wrongFor(right))))

    const answers = results.map((res) => (res.body as { error: { code: string } }).error.code)
    expect(answers.filter((answer) => answer === 'WRONG_CODE')).toHaveLength(pickup.maxTries - 1)
    expect((await Claim.findById(id))!.pickupTries).toBe(pickup.maxTries)
    expect((await give(right)).body).toEqual(code('CODE_LOCKED'))
  })

  it('is taken only by the item’s desk and admins with no interest in it', async () => {
    const { w, ref, id, code: right, give } = await ready()

    expect((await give(right, w.owner)).status).toBe(403)
    expect((await give(right, w.finder)).status).toBe(403)
    expect((await give(right, w.otherStaff)).body).toEqual(code('NOT_FOUND'))
    expect((await w.post(`/desk/claims/${id}/reissue-code`, w.otherStaff)).body).toEqual(code('NOT_FOUND'))
    expect((await w.post(`/desk/claims/${id}/reissue-code`, w.owner)).status).toBe(403)

    // The finder turns out to work at the desk.
    await Item.updateOne({ ref }, { reporter: w.staff.id })
    expect((await give(right)).body).toEqual(code('CONFLICT_OF_INTEREST'))
    for (const action of ['refund', 'reissue-code']) {
      const res = await w.post(`/desk/claims/${id}/${action}`, w.staff, { reason: 'x' })
      expect(res.body).toEqual(code('CONFLICT_OF_INTEREST'))
    }
    // An admin who claimed the item is no better placed.
    await Claim.create({ item: (await Item.findOne({ ref }))!._id, claimant: w.admin.id, lostItem: w.admin.id, slot: 0, status: 'rejected' })
    expect((await give(right, w.admin)).body).toEqual(code('CONFLICT_OF_INTEREST'))
  })

  it('limits how often one person can try a code', async () => {
    const { give, code: right } = await ready(testApp())
    const statuses: number[] = []
    for (let n = 0; n <= rateLimits.pickup.limit; n++) statuses.push((await give(wrongFor(right))).status)

    expect(statuses.at(-1)).toBe(429)
    expect(statuses.filter((status) => status === 429)).toHaveLength(1)
  })
})
