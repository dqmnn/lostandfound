// Builds the people, places and reports a test needs. Each call makes its own, so tests share nothing.
import { randomUUID } from 'node:crypto'
import type { Express } from 'express'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { categories, locationKeys, type Category } from '../src/config/rules.ts'
import { Campus } from '../src/models/Campus.ts'
import { Desk } from '../src/models/Desk.ts'
import { User } from '../src/models/User.ts'
import type { Role } from '../src/models/statuses.ts'
import { secret } from './app.ts'

/** The first bytes of a PNG file, which is what the server goes by. */
export const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])

export const today = () => new Date().toISOString().slice(0, 10)

export const tokenFor = (id: string) => jwt.sign({}, secret, { subject: id, expiresIn: '1h' })

export interface Person {
  id: string
  name: string
  email: string
  phone: string
  auth: { Authorization: string }
}

export async function person(role: Role = 'user', desk: string | null = null): Promise<Person> {
  const tag = randomUUID().slice(0, 8)
  const details = { name: `Name ${tag}`, email: `${tag}@people.test`, phone: `+254700${tag}` }
  const user = await User.create({ ...details, passwordHash: 'not used', role, desk })
  return { ...details, id: user.id, auth: { Authorization: `Bearer ${tokenFor(user.id)}` } }
}

async function desk(campus: string) {
  const created = await Desk.create({
    campus,
    name: 'Desk',
    place: 'Ground floor',
    hours: { days: [1], open: '08:00', close: '17:00' },
  })
  return created.id
}

/** A campus of its own with two desks, their staff, an admin, a finder and an owner. */
export async function world(app: Express) {
  const campus = `campus-${randomUUID().slice(0, 8)}`
  await Campus.create({ key: campus, name: campus, locations: [...locationKeys] })
  const deskId = await desk(campus)
  const otherDeskId = await desk(campus)
  const [staff, otherStaff, admin, finder, owner] = await Promise.all([
    person('staff', deskId),
    person('staff', otherDeskId),
    person('admin'),
    person(),
    person(),
  ])

  const api = request(app)
  const post = (path: string, who: Person, body?: object) => api.post(`/api${path}`).set(who.auth).send(body)
  const get = (path: string, who?: Person) => api.get(`/api${path}`).set(who?.auth ?? {})

  const foundReport = (changes: object = {}) => ({
    title: 'Black bag',
    category: 'electronics' as Category,
    location: 'cafeteria',
    desk: deskId,
    date: today(),
    ...changes,
  })

  const lostReport = (changes: { category?: Category } & Record<string, unknown> = {}) => ({
    title: 'My bag',
    category: 'electronics' as Category,
    campus,
    location: 'cafeteria',
    date: today(),
    reward: categories[changes.category ?? 'electronics'].minReward,
    details: { marks: 'a torn strap' },
    ...changes,
  })

  /** Uploads a small picture and returns its id. */
  async function photo(who: Person) {
    const res = await api.post('/api/photos').set(who.auth).set('Content-Type', 'image/png').send(png)
    if (res.status !== 201) throw new Error(`upload failed: ${res.text}`)
    return (res.body as { id: string }).id
  }

  async function checkIn(ref: string, who: Person = staff, privateMarks = 'scratch near the zip') {
    return post(`/desk/items/${ref}/check-in`, who, { privateMarks, photoId: await photo(who) })
  }

  async function reported(changes: object = {}, who: Person = finder) {
    const res = await post('/items/found', who, foundReport(changes))
    if (res.status !== 201) throw new Error(`report failed: ${res.text}`)
    return (res.body as { ref: string }).ref
  }

  /** A found item that has been checked in, so it is public. */
  async function listed(changes: object = {}, who: Person = finder) {
    const ref = await reported(changes, who)
    // The other person with the right to check in, when the staff member is the finder.
    const by = who === staff ? admin : staff
    const res = await checkIn(ref, by)
    if (res.status !== 200) throw new Error(`check-in failed: ${res.text}`)
    return ref
  }

  async function lost(who: Person = owner, changes: Parameters<typeof lostReport>[0] = {}) {
    const res = await post('/items/lost', who, lostReport(changes))
    if (res.status !== 201) throw new Error(`report failed: ${res.text}`)
    return (res.body as { ref: string }).ref
  }

  /** The request itself, with a new lost report written inside the claim. */
  function claim(ref: string, who: Person = owner, changes: Parameters<typeof lostReport>[0] = {}) {
    // The server takes the category from the found item.
    const report = { ...lostReport(changes), category: undefined }
    return post(`/items/${ref}/claims`, who, { lostReport: report })
  }

  async function claimed(ref: string, who: Person = owner, changes: Parameters<typeof lostReport>[0] = {}) {
    const res = await claim(ref, who, changes)
    if (res.status !== 201) throw new Error(`claim failed: ${res.text}`)
    return (res.body as { id: string }).id
  }

  /** A claim approved by the staff, on a new listed item. */
  async function approved(changes: Parameters<typeof lostReport>[0] = {}, who: Person = owner) {
    const ref = await listed(changes)
    const id = await claimed(ref, who, changes)
    const res = await post(`/desk/claims/${id}/approve`, staff)
    if (res.status !== 200) throw new Error(`approval failed: ${res.text}`)
    return { ref, id }
  }

  /** The same, paid for, with the pickup code the claimant reads. */
  async function paid(changes: Parameters<typeof lostReport>[0] = {}, who: Person = owner) {
    const claim = await approved(changes, who)
    const res = await post(`/claims/${claim.id}/pay`, who)
    if (res.status !== 200) throw new Error(`payment failed: ${res.text}`)
    return { ...claim, code: await codeOf(claim.id, who) }
  }

  async function codeOf(id: string, who: Person = owner) {
    const res = await get(`/claims/${id}/pickup`, who)
    if (res.status !== 200) throw new Error(`no code: ${res.text}`)
    return (res.body as { code: string }).code
  }

  return {
    campus,
    photo,
    checkIn,
    approved,
    paid,
    codeOf,
    deskId,
    otherDeskId,
    staff,
    otherStaff,
    admin,
    finder,
    owner,
    api,
    get,
    post,
    foundReport,
    lostReport,
    reported,
    listed,
    lost,
    claim,
    claimed,
  }
}
