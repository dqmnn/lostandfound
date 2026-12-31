import { describe, expect, it } from 'vitest'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person, world, type Person } from './world.ts'

const app = testApp()

useTestDatabase()

/** A listed found item and a claim on it, with a value to look for in every private field. */
async function secrets(category: 'electronics' | 'id_card') {
  const w = await world(app)
  const found = await w.reported({
    category,
    title: 'Wanjiru title-found',
    description: 'secret-finder-description',
    exactSpot: 'secret-exact-spot',
  })
  await w.checkIn(found, w.staff, 'secret-private-marks')
  const claim = await w.claim(found, w.owner, {
    category,
    title: 'Wanjiru title-lost',
    description: 'lost-description',
    details: { contents: 'secret-contents', marks: 'secret-marks', lastSpot: 'secret-last-spot' },
  })
  const lost = (claim.body as { lostRef: string }).lostRef
  const openLost = await w.lost(w.owner, {
    category,
    title: 'Wanjiru title-open',
    description: 'open-description',
    details: { marks: 'secret-open-marks' },
  })
  return { w, found, lost, openLost }
}

const contacts = (...people: Person[]) => people.flatMap(({ name, email, phone }) => [name, email, phone])

const hidden = ['secret-', 'passwordHash', 'claimSeq']

describe('what the public sees', () => {
  it('has no private value anywhere in the feed, search or item pages', async () => {
    const { w, found, openLost } = await secrets('electronics')
    const stranger = await person()

    for (const who of [undefined, stranger, w.otherStaff]) {
      for (const path of [
        `/items?campus=${w.campus}`,
        `/items?campus=${w.campus}&q=title`,
        `/items/${found}`,
        `/items/${openLost}`,
      ]) {
        const res = await w.get(path, who)
        expect(res.status).toBe(200)
        for (const value of [...hidden, ...contacts(w.finder, w.owner)]) expect(res.text).not.toContain(value)
      }
    }
  })

  it('gives an ID card no name, no description and no search by either', async () => {
    const { w, found, openLost } = await secrets('id_card')

    for (const path of [`/items?campus=${w.campus}`, `/items/${found}`, `/items/${openLost}`]) {
      const res = await w.get(path)
      expect(res.status).toBe(200)
      for (const value of [...hidden, 'Wanjiru', 'title-', 'open-description']) {
        expect(res.text).not.toContain(value)
      }
    }
    expect((await w.get(`/items/${found}`)).body).toMatchObject({ title: null, description: null })
    for (const q of ['Wanjiru', 'title-found', 'title-open', 'open-description', 'secret']) {
      expect((await w.get(`/items?campus=${w.campus}&q=${q}`)).body, q).toEqual({
        items: [],
        nextCursor: null,
        counts: { found: 0, lost: 0 },
      })
    }
    expect((await w.get(`/items?campus=${w.campus}&q=${found}`)).body).toMatchObject({ items: [{ ref: found }] })
  })

  it('cannot tell a hidden lost report from one that does not exist', async () => {
    const { w, lost } = await secrets('electronics')
    const missing = await w.get('/items/LF-999999')

    for (const who of [undefined, w.finder, w.staff]) {
      const res = await w.get(`/items/${lost}`, who)
      expect([res.status, res.body]).toEqual([missing.status, missing.body])
    }
  })
})

describe('what each person sees', () => {
  it('keeps the desk’s marks from the finder, and everything private from a claimant', async () => {
    const { w, found } = await secrets('electronics')

    const asFinder = await w.get(`/items/${found}`, w.finder)
    expect(asFinder.text).toContain('secret-exact-spot')
    expect(asFinder.text).not.toContain('secret-private-marks')

    for (const path of [`/items/${found}`, '/me/claims']) {
      const res = await w.get(path, w.owner)
      for (const value of ['secret-', ...contacts(w.finder)]) expect(res.text).not.toContain(value)
    }
  })

  it('shows staff and admins the marks, with contact details for admins only', async () => {
    const { w, found } = await secrets('electronics')

    const asStaff = await w.get(`/items/${found}`, w.staff)
    expect(asStaff.body).toMatchObject({ reporter: { name: w.finder.name } })
    expect(asStaff.text).toContain('secret-private-marks')
    expect(asStaff.text).not.toContain(w.finder.email)
    expect(asStaff.text).not.toContain(w.finder.phone)

    const asAdmin = await w.get(`/items/${found}`, w.admin)
    expect(asAdmin.body).toMatchObject({ reporter: { email: w.finder.email, phone: w.finder.phone } })
  })

  it('treats staff who are claiming an item like anyone else', async () => {
    const { w, found } = await secrets('electronics')
    await w.claimed(found, w.staff)

    for (const path of [`/items/${found}`, '/desk/queue?view=claims']) {
      const res = await w.get(path, w.staff)
      expect(res.status).toBe(200)
      expect(res.text).not.toContain('secret-private-marks')
      expect(res.text).not.toContain('secret-exact-spot')
    }
  })
})
