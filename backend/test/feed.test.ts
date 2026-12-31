import { describe, expect, it } from 'vitest'
import { lists } from '../src/config/rules.ts'
import { Item } from '../src/models/Item.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { today, world } from './world.ts'

const app = testApp()

useTestDatabase()

type Page = { items: { ref: string }[]; nextCursor: string | null }

/** A world, and the references the feed returns for its campus. */
async function setUp() {
  const w = await world(app)
  const refs = async (query = '') => {
    const res = await w.get(`/items?campus=${w.campus}&${query}`)
    expect(res.status).toBe(200)
    return (res.body as Page).items.map((item) => item.ref)
  }
  return { w, refs }
}

describe('the public feed', () => {
  it('shows found items at a desk and lost items still searched for', async () => {
    const { w, refs } = await setUp()
    const found = await w.listed()
    const lost = await w.lost()
    await w.reported()
    const closed = await w.lost()
    await w.post(`/items/${closed}/close`, w.owner)

    expect((await refs()).sort()).toEqual([found, lost].sort())
    expect(await refs('type=found')).toEqual([found])
    expect(await refs('type=lost')).toEqual([lost])
  })

  it('counts what matches of each type, whichever type is shown', async () => {
    const { w } = await setUp()
    await w.listed()
    await w.listed({ category: 'books' })
    await w.lost()
    await w.reported()
    const counts = async (query: string) =>
      ((await w.get(`/items?campus=${w.campus}&${query}`)).body as { counts?: object }).counts

    expect(await counts('type=found')).toEqual({ found: 2, lost: 1 })
    expect(await counts('type=lost&category=books')).toEqual({ found: 1, lost: 0 })
  })

  it('filters by category, location and dates', async () => {
    const { w, refs } = await setUp()
    const old = await w.listed({ date: '2026-01-10', location: 'parking_lot' })
    const book = await w.listed({ category: 'books' })

    expect(await refs('category=books')).toEqual([book])
    expect(await refs('location=parking_lot')).toEqual([old])
    expect(await refs('from=2026-01-11')).toEqual([book])
    expect(await refs('to=2026-01-10')).toEqual([old])
    expect(await refs(`from=${today()}&to=${today()}`)).toEqual([book])
  })

  it('searches titles, references and lost descriptions as plain text', async () => {
    const { w, refs } = await setUp()
    const found = await w.listed({ title: 'Red (wool) scarf', description: 'finderwords' })
    const lost = await w.lost(w.owner, { description: 'lostwords' })

    expect(await refs('q=wool')).toEqual([found])
    expect(await refs(`q=${encodeURIComponent('(WOOL)')}`)).toEqual([found])
    expect(await refs(`q=${found}`)).toEqual([found])
    expect(await refs('q=lostwords')).toEqual([lost])
    // A finder's description is private, so searching cannot confirm it.
    expect(await refs('q=finderwords')).toEqual([])
    expect(await refs(`q=${encodeURIComponent('.*')}`)).toEqual([])
    expect((await w.get(`/items?q=${encodeURIComponent('(')}`)).status).toBe(200)
  })

  it('takes any search text and matches it literally', async () => {
    const { w, refs } = await setUp()
    const search = (q: string) => refs(`q=${encodeURIComponent(q)}`)
    const special = await w.listed({ title: 'Tag \\^$.*+?()[]{}| end' })
    const wide = await w.listed({ title: 'blue\u3000bottle' })

    expect(await search('\\^$.*+?()[]{}|')).toEqual([special])
    for (const character of '\\^$.*+?()[]{}|') expect(await search(character), character).toEqual([special])
    expect(await search('blue\u3000bottle')).toEqual([wide])
    for (const odd of ['\u2028', '\u2029', '\uFEFF', '\u00A0', '\u200B', '\n', '\t', '#', '-', '/', '\u{1F392}']) {
      expect(await search(`a${odd}b`), JSON.stringify(odd)).toEqual([])
    }
  })

  it('refuses a NUL character in any text, as a validation error', async () => {
    const { w } = await setUp()
    const refused = [
      await w.get('/items?q=a%00b'),
      await w.get('/items?campus=%00'),
      await w.post('/items/found', w.finder, w.foundReport({ title: 'a\0b' })),
      await w.post('/items/lost', w.owner, w.lostReport({ details: { marks: 'a\0b' } })),
    ]

    for (const res of refused) {
      expect(res.status).toBe(400)
      expect(res.body).toMatchObject({ error: { code: 'VALIDATION' } })
    }
  })

  it('refuses query values that are not plain strings', async () => {
    const { w } = await setUp()

    for (const query of ['q=a&q=b', 'campus=a&campus=b', 'category=nonsense', 'from=yesterday', 'cursor=abc']) {
      expect((await w.get(`/items?${query}`)).status, query).toBe(400)
    }
    // Brackets are not read as objects: this is just an unknown name.
    expect((await w.get('/items?campus[$ne]=x')).status).toBe(200)
  })

  it('pages through items of the same date without skipping or repeating any', async () => {
    const { w } = await setUp()
    const total = lists.pageSize * 2 + 3
    const made = await Item.create(
      Array.from({ length: total }, (_, n) => ({
        ref: `${w.campus}-${n}`,
        type: 'found' as const,
        status: 'at_desk' as const,
        category: 'other' as const,
        campus: w.campus,
        location: 'other' as const,
        desk: w.deskId,
        title: 'Thing',
        date: new Date('2026-05-05'),
      })),
    )

    const seen: string[] = []
    let cursor = ''
    let pages = 0
    do {
      const res = await w.get(`/items?campus=${w.campus}${cursor}`)
      const page = res.body as Page
      seen.push(...page.items.map((item) => item.ref))
      cursor = page.nextCursor ? `&cursor=${page.nextCursor}` : ''
      pages++
    } while (cursor)

    expect(pages).toBe(3)
    expect(seen.sort()).toEqual(made.map((item) => item.ref).sort())
  })
})
