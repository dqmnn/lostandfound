import { describe, expect, it } from 'vitest'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { spyProvider } from './provider.ts'
import { person, world } from './world.ts'

const code = (value: string) => ({ error: { code: value, fields: {} } })
const reason = { reason: 'The wrong item was at the counter' }

useTestDatabase()

/** An approved claim on an app whose payment provider is watched. */
async function approved(provider = spyProvider()) {
  const w = await world(testApp({ payments: provider }))
  const ref = await w.listed()
  const id = await w.claimed(ref)
  await w.post(`/desk/claims/${id}/approve`, w.staff)
  const state = async () => ({
    claim: (await Claim.findById(id))!.status,
    item: (await Item.findOne({ ref }))!.status,
    payment: (await Transaction.findOne({ claim: id }))!.status,
  })
  return { w, ref, id, provider, state }
}

const expired = (id: string) => Claim.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) })

describe('paying', () => {
  it('is for the claimant only, and puts the money in escrow', async () => {
    const { w, id, state, provider } = await approved()

    for (const who of [w.finder, w.staff, w.admin, await person()]) {
      expect((await w.post(`/claims/${id}/pay`, who)).status).toBe(404)
    }
    const res = await w.post(`/claims/${id}/pay`, w.owner)

    expect(res.body).toMatchObject({ status: 'paid', payment: { status: 'escrowed' } })
    expect(await state()).toEqual({ claim: 'paid', item: 'ready_for_pickup', payment: 'escrowed' })
    expect(provider.charged.size).toBe(1)
  })

  it('takes the money once, however often and however fast it is sent', async () => {
    const { w, id, provider, state } = await approved()

    const together = await Promise.all([1, 2, 3].map(() => w.post(`/claims/${id}/pay`, w.owner)))
    const again = await w.post(`/claims/${id}/pay`, w.owner)

    expect([...together, again].map((res) => res.status)).toEqual([200, 200, 200, 200])
    expect(provider.charged.size).toBe(1)
    expect(provider.refunded.size).toBe(0)
    expect((await state()).payment).toBe('escrowed')
    expect(await Transaction.countDocuments({ claim: id })).toBe(1)
  })

  it('is refused once the approval has run out, even before the expiry job has run', async () => {
    const { w, id, provider, state } = await approved()
    await expired(id)

    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toEqual(code('APPROVAL_EXPIRED'))

    expect(provider.charged.size).toBe(0)
    expect(await state()).toMatchObject({ claim: 'approved', payment: 'awaiting_payment' })
  })

  it('gives the money back when the approval runs out while the provider is working', async () => {
    const provider = spyProvider()
    const { w, id, state } = await approved(provider)
    provider.whilePaying = () => expired(id)

    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toEqual(code('APPROVAL_EXPIRED'))

    expect([...provider.refunded]).toEqual([id])
    expect((await state()).payment).toBe('awaiting_payment')
  })

  it('gives the money back when the claim is withdrawn while the provider is working', async () => {
    const provider = spyProvider()
    const { w, id, state } = await approved(provider)
    provider.whilePaying = () => w.post(`/claims/${id}/withdraw`, w.owner)

    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toEqual(code('INVALID_STATE'))

    expect([...provider.refunded]).toEqual([id])
    expect(await state()).toEqual({ claim: 'withdrawn', item: 'at_desk', payment: 'cancelled' })
  })

  it('waits for a provider that answers later, and reports one that refuses', async () => {
    const provider = spyProvider()
    const { w, id, state } = await approved(provider)

    provider.state = 'failed'
    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toEqual(code('PAYMENT_FAILED'))
    provider.state = 'pending'
    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toMatchObject({ status: 'approved' })

    expect((await state()).payment).toBe('awaiting_payment')
  })
})

describe('a refund at the desk', () => {
  it('returns all of it, lists the item again and frees the held claims', async () => {
    const { w, ref, id, provider, state } = await approved()
    // Another claim was made before the approval and is held.
    await Item.updateOne({ ref }, { status: 'at_desk' })
    const rival = await w.claimed(ref, await person())
    await Item.updateOne({ ref }, { status: 'reserved' })
    await w.post(`/claims/${id}/pay`, w.owner)

    const res = await w.post(`/desk/claims/${id}/refund`, w.staff, reason)

    expect(res.status).toBe(200)
    expect(await state()).toEqual({ claim: 'refunded', item: 'at_desk', payment: 'refunded' })
    expect([...provider.refunded]).toEqual([id])
    const lost = (await Claim.findById(id))!.lostItem
    expect((await Item.findById(lost))!.status).toBe('searching')
    expect((await w.post(`/desk/claims/${rival}/approve`, w.staff)).status).toBe(200)
  })

  it('happens once when sent twice at once', async () => {
    const { w, id, provider } = await approved()
    await w.post(`/claims/${id}/pay`, w.owner)

    const results = await Promise.all(
      [w.staff, w.admin].map((who) => w.post(`/desk/claims/${id}/refund`, who, reason)),
    )
    const again = await w.post(`/desk/claims/${id}/refund`, w.staff, reason)

    expect([...results, again].map((res) => res.status)).toEqual([200, 200, 200])
    expect(provider.refunds).toBeGreaterThan(0)
    expect(provider.refunded.size).toBe(1)
  })

  it('is for the item’s desk and admins, and only for a paid claim', async () => {
    const { w, id } = await approved()
    const refund = (who: typeof w.owner) => w.post(`/desk/claims/${id}/refund`, who, reason)

    expect((await refund(w.staff)).body).toEqual(code('INVALID_STATE'))
    await w.post(`/claims/${id}/pay`, w.owner)
    expect((await refund(w.owner)).status).toBe(403)
    expect((await refund(w.finder)).status).toBe(403)
    expect((await refund(w.otherStaff)).body).toEqual(code('NOT_FOUND'))
    expect((await w.post(`/desk/claims/${id}/refund`, w.staff, {})).status).toBe(400)
    expect((await refund(w.admin)).status).toBe(200)
  })

  it('stays marked for the provider when the provider fails', async () => {
    const provider = spyProvider()
    const { w, id } = await approved(provider)
    await w.post(`/claims/${id}/pay`, w.owner)
    provider.down = true

    expect((await w.post(`/desk/claims/${id}/refund`, w.staff, reason)).status).toBe(200)

    expect((await Transaction.findOne({ claim: id }))!.providerPending).toBe(true)
  })
})
