import { describe, expect, it } from 'vitest'
import { photos, rateLimits } from '../src/config/rules.ts'
import { Item } from '../src/models/Item.ts'
import { Photo } from '../src/models/Photo.ts'
import { runJobs } from '../src/services/jobs.ts'
import { demoProvider } from '../src/services/payments.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, png, world, type Person } from './world.ts'

const app = testApp()

useTestDatabase()

async function setUp() {
  const w = await world(app)
  const send = (data: Buffer, type = 'image/png', who: Person = w.owner) =>
    w.api.post('/api/photos').set(who.auth).set('Content-Type', type).send(data)
  const see = async (id: string | null | undefined, who?: Person) => (await w.get(`/photos/${id}`, who)).status
  const photoOf = async (ref: string) => (await Item.findOne({ ref }))!.photo?.toString()
  return { w, send, see, photoOf }
}

describe('uploading', () => {
  it('goes by the first bytes, not the header, and serves with that type', async () => {
    const { w, send } = await setUp()
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2])
    const webp = Buffer.from('RIFF1234WEBPVP8 ')

    for (const [data, type] of [
      [png, 'image/png'],
      [jpeg, 'image/jpeg'],
      [webp, 'image/webp'],
    ] as const) {
      const res = await send(data, 'text/html')
      expect(res.status).toBe(201)
      const got = await w.get(`/photos/${(res.body as { id: string }).id}`, w.owner)
      expect(got.headers['content-type']).toBe(type)
      expect(got.headers['x-content-type-options']).toBe('nosniff')
      expect(got.headers['cache-control']).toBe('private, no-store')
    }
    for (const data of [Buffer.from('<svg onload=alert(1)>'), Buffer.from('GIF89a...'), Buffer.alloc(0)]) {
      expect((await send(data)).body).toMatchObject({ error: { code: 'UNSUPPORTED_PHOTO' } })
    }
    expect((await w.api.post('/api/photos').send(png)).status).toBe(401)
  })

  it('takes no more than the size limit', async () => {
    const { send } = await setUp()
    const sized = (bytes: number) => Buffer.concat([png, Buffer.alloc(bytes - png.length)])

    expect((await send(sized(photos.maxBytes))).status).toBe(201)
    expect((await send(sized(photos.maxBytes + 1))).body).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } })
  })

  it('keeps only a few unused uploads per person, and drops old ones', async () => {
    const { w, send, photoOf } = await setUp()
    const used = await w.listed()
    for (let n = 0; n < photos.maxUnattached + 3; n++) await send(png)
    expect(await Photo.countDocuments({ owner: w.owner.id })).toBe(photos.maxUnattached)

    await runJobs(demoProvider)
    expect(await Photo.countDocuments({ owner: w.owner.id })).toBe(photos.maxUnattached)
    await runJobs(demoProvider, new Date(Date.now() + (photos.unusedHours + 1) * 3_600_000))

    expect(await Photo.countDocuments({ owner: w.owner.id })).toBe(0)
    expect(await Photo.countDocuments({ _id: await photoOf(used) })).toBe(1)
  })

  it('stops when all photos together reach the storage limit', async () => {
    const { w, send } = await setUp()
    const huge = await Photo.create({ owner: w.owner.id, type: 'image/png', data: png, size: photos.maxStoredBytes })

    const res = await send(png)
    expect([res.status, res.body]).toMatchObject([507, { error: { code: 'STORAGE_FULL' } }])

    await huge.deleteOne()
    expect((await send(png)).status).toBe(201)
  })

  it('limits how often one person can upload', async () => {
    const w = await world(testApp())
    const statuses: number[] = []
    for (let n = 0; n <= rateLimits.upload.limit; n++) {
      statuses.push((await w.api.post('/api/photos').set(w.owner.auth).send(Buffer.from('x'))).status)
    }
    expect(statuses.at(-1)).toBe(429)
    expect(statuses.filter((status) => status === 429)).toHaveLength(1)
  })

  it('lets a person use only their own unused photo', async () => {
    const { w } = await setUp()
    const theirs = await w.photo(w.finder)
    const own = await w.photo(w.owner)
    const report = (photoId: string) => w.post('/items/lost', w.owner, w.lostReport({ photoId }))

    expect((await report(theirs)).body).toMatchObject({ error: { fields: { photoId: 'unavailable' } } })
    expect((await report(own)).status).toBe(201)
    expect((await report(own)).status).toBe(400)
    expect(await Item.countDocuments({ reporter: w.owner.id })).toBe(1)
    // The same in a check-in: the desk cannot reuse the finder's upload.
    const ref = await w.reported()
    const res = await w.post(`/desk/items/${ref}/check-in`, w.staff, { privateMarks: 'x', photoId: theirs })
    expect(res.status).toBe(400)
    expect((await Item.findOne({ ref }))!.status).toBe('reported')
  })
})

describe('who sees a photo', () => {
  it('is everyone while the item is public, and no shared cache otherwise', async () => {
    const { w, see, photoOf } = await setUp()
    const before = await w.photo(w.finder)
    const ref = await w.reported({ photoId: before })
    expect([await see(before), await see(before, await person()), await see(before, w.otherStaff)]).toEqual([
      404, 404, 404,
    ])
    expect([await see(before, w.finder), await see(before, w.staff), await see(before, w.admin)]).toEqual([
      200, 200, 200,
    ])

    await w.checkIn(ref)

    const desk = await photoOf(ref)
    expect(desk).not.toBe(before)
    expect((await w.get(`/photos/${desk}`)).headers['cache-control']).toBe('public, no-cache')
    expect((await w.get(`/items/${ref}`)).body).toMatchObject({ photo: desk })
    // The replaced photo is nobody's but its uploader's.
    expect([await see(before, w.staff), await see(before, w.finder)]).toEqual([404, 200])

    const id = await w.claimed(ref)
    await w.post(`/desk/claims/${id}/approve`, w.staff)
    // Reserved, so no longer public.
    expect([await see(desk), await see(desk, await person()), await see(desk, w.owner)]).toEqual([404, 404, 200])
    expect((await w.get('/photos/nonsense')).status).toBe(404)
  })

  it('is never everyone for an ID card, also when the category changes to it', async () => {
    const { w, see, photoOf } = await setUp()
    const found = await w.listed({ category: 'id_card' })
    const card = await photoOf(found)
    const mine = await w.photo(w.owner)
    const lost = await w.lost(w.owner, { photoId: mine })

    expect((await w.get(`/items/${lost}`)).body).toMatchObject({ photo: mine })
    expect(await see(mine)).toBe(200)
    await w.api.patch(`/api/items/${lost}`).set(w.owner.auth).send({ category: 'id_card', reward: 100 })

    expect([await see(mine), await see(mine, w.finder), await see(mine, w.staff)]).toEqual([404, 404, 404])
    expect([await see(mine, w.owner), await see(mine, w.admin)]).toEqual([200, 200])
    expect((await w.get(`/items/${lost}`)).body).toMatchObject({ photo: null })
    expect((await w.get(`/items/${found}`)).body).toMatchObject({ photo: null })
    expect((await w.get(`/items?campus=${w.campus}`)).text).not.toContain(card!)

    // Claiming it does not show it either; the desk that decides sees both photos.
    const made = await w.post(`/items/${found}/claims`, w.owner, { lostRef: lost })
    expect(made.status).toBe(201)
    expect([await see(card), await see(card, w.owner), await see(card, w.otherStaff)]).toEqual([404, 404, 404])
    expect([await see(card, w.staff), await see(card, w.admin), await see(mine, w.staff)]).toEqual([
      200, 200, 200,
    ])
    expect(await see(mine, w.otherStaff)).toBe(404)
  })

  it('keeps a rival’s lost photo from staff who are claiming the same item', async () => {
    const { w, see } = await setUp()
    const ref = await w.listed()
    const mine = await w.photo(w.owner)
    await w.claimed(ref, w.owner, { category: 'electronics', photoId: mine })
    expect(await see(mine, w.staff)).toBe(200)

    await w.claimed(ref, w.staff)

    expect(await see(mine, w.staff)).toBe(404)
  })

  it('counts a new photo on a lost report as an edit', async () => {
    const { w } = await setUp()
    const lost = await w.lost()
    const change = (body: object) => w.api.patch(`/api/items/${lost}`).set(w.owner.auth).send(body)
    const photoId = await w.photo(w.owner)

    await change({ reward: 700 })
    expect((await Item.findOne({ ref: lost }))!.editedAt).toBeNull()
    expect((await change({ photoId })).body).toMatchObject({ photo: photoId })
    expect((await Item.findOne({ ref: lost }))!.editedAt).not.toBeNull()
  })
})
