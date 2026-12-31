import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { Claim } from '../src/models/Claim.ts'
import { Item } from '../src/models/Item.ts'
import { Photo } from '../src/models/Photo.ts'
import { SeedMark } from '../src/models/SeedMark.ts'
import { Transaction } from '../src/models/Transaction.ts'
import { User } from '../src/models/User.ts'
import { claimStatuses, foundStatuses, lostStatuses, transactionStatuses } from '../src/models/statuses.ts'
import { seedDemoData } from '../src/seed.ts'
import { prepareDemo } from '../src/services/demo.ts'
import { runJobs } from '../src/services/jobs.ts'
import { demoProvider } from '../src/services/payments.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { png } from './world.ts'

const app = testApp({ DEMO_MODE: true })
const tomorrow = () => new Date(Date.now() + 86_400_000)

// One database, changed step by step: these tests run in order.
useTestDatabase()

async function signIn(role: 'user' | 'staff' | 'admin') {
  const res = await request(app).post('/api/auth/demo').send({ role })
  const auth = { Authorization: `Bearer ${(res.body as { token: string }).token}` }
  return {
    get: (path: string) => request(app).get(`/api${path}`).set(auth),
    post: (path: string, body?: object) => request(app).post(`/api${path}`).set(auth).send(body),
  }
}

type Listed<Row> = { items: Row[] }
interface QueueRow {
  ref: string
  view: string
  pickup: { claimId: string; uncollected: boolean; disputed: boolean } | null
  claims: { count: number } | null
  disposable: boolean
}
interface MyClaim {
  id: string
  status: string
  item: { ref: string }
}

describe('the demo database', () => {
  it('is never cleared or filled when something else made it', async () => {
    const person = await User.create({ name: 'Real person', email: 'real@people.test', passwordHash: 'x' })

    for (const at of [new Date(), tomorrow()]) await runJobs(demoProvider, at, true)

    expect(await User.countDocuments()).toBe(1)
    expect(await User.exists({ _id: person._id })).not.toBeNull()
    expect(await SeedMark.countDocuments()).toBe(0)
    await expect(seedDemoData()).rejects.toThrow('already has data')
    await User.deleteMany({})
  })

  it('is seeded by the next run when the first attempt fails', async () => {
    vi.spyOn(Claim, 'create').mockRejectedValueOnce(new Error('connection lost'))
    await expect(prepareDemo()).rejects.toThrow('connection lost')

    await prepareDemo()

    expect(await Claim.countDocuments()).toBeGreaterThan(0)
    expect(await User.countDocuments()).toBe(8)
    vi.restoreAllMocks()
    await Promise.all(Object.values(User.db.models).map((model) => model.deleteMany({})))
  })

  it('is seeded when empty, with every status in it', async () => {
    await prepareDemo()

    const statuses = async (type: 'found' | 'lost') => (await Item.distinct('status', { type })).sort()
    expect(await statuses('found')).toEqual([...foundStatuses].sort())
    expect(await statuses('lost')).toEqual([...lostStatuses].sort())
    expect((await Claim.distinct('status')).sort()).toEqual([...claimStatuses].sort())
    expect((await Transaction.distinct('status')).sort()).toEqual([...transactionStatuses].sort())
    expect(await Photo.countDocuments()).toBeGreaterThan(10)
    expect(await Photo.countDocuments({ item: null })).toBe(0)
  })

  it('survives the jobs without anything expiring at once', async () => {
    const counts = async () =>
      JSON.stringify(await Item.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }, { $sort: { _id: 1 } }]))
    const before = await counts()

    await runJobs(demoProvider, new Date(), true)

    expect(await counts()).toBe(before)
  })

  it('gives the demo accounts a whole flow to do in one sitting', async () => {
    const [student, staff, admin] = [await signIn('user'), await signIn('staff'), await signIn('admin')]
    const queue = async (view: string) =>
      ((await staff.get(`/desk/queue?view=${view}`)).body as Listed<QueueRow>).items

    // Something to check in, to decide (one asks for a waiver) and to hand over, none of it theirs.
    const incoming = await queue('incoming')
    const toDecide = await queue('claims')
    const toHandOver = await queue('pickup')
    expect(incoming.length).toBeGreaterThanOrEqual(2)
    expect(toDecide.length).toBeGreaterThanOrEqual(2)
    // Two people want one of them, and only one had reported it lost before it was listed.
    const contested = toDecide.find((row) => row.claims?.count === 2)!
    const rivals = (await staff.get(`/desk/items/${contested.ref}/claims`)).body as Listed<{ reportedBeforeListing: boolean }>
    expect(rivals.items.map((claim) => claim.reportedBeforeListing).sort()).toEqual([false, true])
    expect([...incoming, ...toDecide, ...toHandOver].every((row) => row.view === 'staff')).toBe(true)
    expect(toHandOver.some((row) => row.pickup!.uncollected)).toBe(true)
    expect(toHandOver.some((row) => row.pickup!.disputed)).toBe(true)
    expect(((await admin.get('/admin/disputes')).body as Listed<object>).items).toHaveLength(1)
    expect((await queue('disposal')).length).toBeGreaterThan(0)

    // The student: one to pay, one to collect, a reward coming and a match to claim.
    const mine = ((await student.get('/me/claims')).body as Listed<MyClaim>).items
    const toPay = mine.find((claim) => claim.status === 'approved')!
    const toCollect = mine.find((claim) => claim.status === 'paid')!
    const reported = ((await student.get('/me/items')).body as Listed<{ earning: object | null }>).items
    expect(reported.map((item) => item.earning)).toContainEqual({ status: 'escrowed', amount: 240 })
    const matches = ((await student.get('/me/matches')).body as Listed<{ matches: { ref: string }[] }>).items
    expect(matches).toHaveLength(1)

    for (const claim of [toCollect, toPay]) {
      expect((await student.post(`/claims/${claim.id}/pay`)).status).toBe(200)
      const { code } = (await student.get(`/claims/${claim.id}/pickup`)).body as { code: string }
      expect((await staff.post('/desk/pickup', { ref: claim.item.ref, code })).status).toBe(200)
    }

    // And from the start: claim the match, approve it, pay, collect.
    const ref = matches[0]!.matches[0]!.ref
    const lostRef = ((await student.get('/me/matches')).body as Listed<{ lost: { ref: string } }>).items[0]!.lost.ref
    const made = await student.post(`/items/${ref}/claims`, { lostRef })
    expect(made.status).toBe(201)
    const { id } = made.body as { id: string }
    expect((await staff.post(`/desk/claims/${id}/approve`)).status).toBe(200)
    expect((await student.post(`/claims/${id}/pay`)).status).toBe(200)
    const { code } = (await student.get(`/claims/${id}/pickup`)).body as { code: string }
    expect((await staff.post('/desk/pickup', { ref, code })).status).toBe(200)

    // A new report, checked in with a photo.
    const found = await student.post('/items/found', {
      title: 'Green notebook',
      category: 'books',
      location: 'cafeteria',
      desk: (await User.findOne({ demo: true, role: 'staff' }))!.desk!.toString(),
      date: new Date().toISOString().slice(0, 10),
    })
    const upload = await staff.post('/photos').set('Content-Type', 'image/png').send(png)
    const checkedIn = await staff.post(`/desk/items/${(found.body as { ref: string }).ref}/check-in`, {
      privateMarks: 'Name on the first page',
      photoId: (upload.body as { id: string }).id,
    })
    expect(checkedIn.status).toBe(200)
  })

  it('is reset the next day, and not before', async () => {
    const changed = () => Item.countDocuments({ title: 'Green notebook' })

    await runJobs(demoProvider, new Date(), true)
    expect(await changed()).toBe(1)
    // Without demo mode nothing is ever cleared.
    await runJobs(demoProvider, tomorrow())
    expect(await changed()).toBe(1)

    await Promise.all([prepareDemo(tomorrow()), prepareDemo(tomorrow())])

    expect(await changed()).toBe(0)
    expect(await User.countDocuments({ demo: true })).toBe(3)
    expect(await User.countDocuments()).toBe(8)
    expect((await Item.findOne().sort({ ref: 1 }))!.ref).toBe('LF-0001')
  })

  it('is cleared and seeded again after a seed that stopped halfway', async () => {
    await SeedMark.updateOne({ _id: 'demo' }, { day: null })
    await Claim.deleteMany({})

    await prepareDemo()

    expect(await Claim.countDocuments()).toBeGreaterThan(0)
    expect(await User.countDocuments()).toBe(8)
  })
})
