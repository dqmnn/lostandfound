import { describe, expect, it, vi } from 'vitest'
import { time } from '../src/config/rules.ts'
import { AuditLog } from '../src/models/AuditLog.ts'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Notification } from '../src/models/Notification.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { runJobs } from '../src/services/jobs.ts'
import { expireApproval, expireReport } from '../src/services/lifecycle.ts'
import { demoProvider } from '../src/services/payments.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { spyProvider } from './provider.ts'
import { person, world } from './world.ts'

const app = testApp()
const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000)

// The jobs look at the whole database, so this file's tests run one after another on it.
useTestDatabase()

const statusOf = async (ref: string) => (await Item.findOne({ ref }))!.status
const run = (hours: number) => runJobs(demoProvider, hoursFromNow(hours))

describe('the expiry job', () => {
  it('expires a report that is not handed in, and not a minute before', async () => {
    const w = await world(app)
    const ref = await w.reported()

    await run(time.reportExpiryHours - 0.02)
    expect(await statusOf(ref)).toBe('reported')

    await run(time.reportExpiryHours + 0.02)
    expect(await statusOf(ref)).toBe('expired')
    expect(await Notification.countDocuments({ user: w.finder.id, type: 'report_expired' })).toBe(1)
    expect(await AuditLog.countDocuments({ action: 'report_expired', actor: null })).toBeGreaterThan(0)
  })

  it('ends an unpaid approval, lists the item again and frees the held claims', async () => {
    const w = await world(app)
    const ref = await w.listed()
    const id = await w.claimed(ref)
    const held = await w.claimed(ref, await person())
    await w.post(`/desk/claims/${id}/approve`, w.staff)

    await run(time.approvalExpiryHours - 0.02)
    expect((await Claim.findById(id))!.status).toBe('approved')

    await run(time.approvalExpiryHours + 0.02)

    const claim = (await Claim.findById(id))!
    expect(claim.status).toBe('expired')
    expect(await statusOf(ref)).toBe('at_desk')
    expect((await Transaction.findOne({ claim: id }))!.status).toBe('cancelled')
    expect((await Item.findById(claim.lostItem))!.status).toBe('searching')
    expect((await w.post(`/claims/${id}/pay`, w.owner)).body).toMatchObject({
      error: { code: 'APPROVAL_EXPIRED' },
    })
    expect((await w.post(`/desk/claims/${held}/approve`, w.staff)).status).toBe(200)
  })

  it('leaves a record alone that is no longer due when its turn comes', async () => {
    const w = await world(app)
    const report = (await Item.findOne({ ref: await w.reported() }))!
    const id = await w.claimed(await w.listed())
    await w.post(`/desk/claims/${id}/approve`, w.staff)
    const claim = (await Claim.findById(id))!

    await expireReport(report._id, new Date())
    await expireApproval(claim._id, new Date())

    expect(await statusOf(report.ref)).toBe('reported')
    expect((await Claim.findById(id))!.status).toBe('approved')
  })

  it('does everything once when run twice at once', async () => {
    const w = await world(app)
    const report = await w.reported()
    const { id } = await w.approved()

    await Promise.all([run(100), run(100)])

    const item = (await Item.findOne({ ref: report }))!
    expect(await AuditLog.countDocuments({ item: item._id, action: 'report_expired' })).toBe(1)
    expect(await AuditLog.countDocuments({ claim: id, action: 'claim_expired' })).toBe(1)
    expect(await Notification.countDocuments({ claim: id, user: w.owner.id, type: 'claim_expired' })).toBe(1)
  })

  it('carries on past a record that fails', async () => {
    const w = await world(app)
    const broken = await w.approved()
    const fine = await w.approved({}, await person())
    await Item.updateOne({ ref: broken.ref }, { status: 'at_desk' })
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

    await run(time.approvalExpiryHours + 1)

    expect((await Claim.findById(broken.id))!.status).toBe('approved')
    expect((await Claim.findById(fine.id))!.status).toBe('expired')
    expect(logged).toHaveBeenCalled()
    logged.mockRestore()
    // Mended, so the tests that follow run on a sound database.
    await Item.updateOne({ ref: broken.ref }, { status: 'reserved' })
  })

  it('leaves alone an approval that was paid in time', async () => {
    const w = await world(app)
    const { id } = await w.paid()

    await run(1000)

    expect((await Claim.findById(id))!.status).toBe('paid')
  })

  it('never ends a claim that was just paid', async () => {
    const w = await world(app)
    for (let attempt = 0; attempt < 5; attempt++) {
      const claimant = await person()
      const { ref, id } = await w.approved({}, claimant)
      // The job's clock is past the expiry while the payment's is not.
      await Promise.all([run(time.approvalExpiryHours + 1), w.post(`/claims/${id}/pay`, claimant)])

      const claim = (await Claim.findById(id))!.status
      const payment = (await Transaction.findOne({ claim: id }))!.status
      expect([claim, payment, await statusOf(ref)]).toEqual(
        claim === 'paid' ? ['paid', 'escrowed', 'ready_for_pickup'] : ['expired', 'cancelled', 'at_desk'],
      )
    }
  })

  it('tries again for money the provider did not take', async () => {
    const provider = spyProvider()
    const w = await world(testApp({ payments: provider }))
    const { id } = await w.paid()
    provider.down = true
    await w.post(`/desk/claims/${id}/refund`, w.staff, { reason: 'Wrong item' })
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    await runJobs(provider)
    logged.mockRestore()
    expect(provider.refunded.size).toBe(0)

    provider.down = false
    await runJobs(provider)

    expect([...provider.refunded]).toEqual([id])
    expect((await Transaction.findOne({ claim: id }))!.providerPending).toBe(false)
  })
})
