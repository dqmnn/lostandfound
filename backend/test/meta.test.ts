import { describe, expect, it } from 'vitest'
import { categories, categoryKeys, claims, locationKeys, reference, time } from '../src/config/rules.ts'
import { testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { world } from './world.ts'

useTestDatabase()

describe('GET /meta', () => {
  it('lists categories, minimums, limits, campuses and desks as keys', async () => {
    const w = await world(testApp({ DEMO_MODE: true }))

    const res = await w.get('/meta')

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      demo: true,
      categories: categoryKeys.map((key) => ({ key, minReward: categories[key].minReward })),
      locations: locationKeys,
      reference,
      limits: { maxOpenClaims: claims.maxOpenPerPerson, disposalAfterDays: time.disposalAfterDays },
      campuses: [{ key: w.campus }],
      desks: [{ campus: w.campus }, { campus: w.campus }],
    })
    expect(res.text).not.toContain(w.staff.email)
  })

  it('says when this is not a demo', async () => {
    const res = await (await world(testApp())).get('/meta')

    expect(res.body).toMatchObject({ demo: false })
  })
})
