// The numbers in docs/PRODUCT.md, written out again: other tests take them from rules.ts,
// so without these a changed amount or period would go unnoticed.
import { describe, expect, it, vi } from 'vitest'
import { categories, claims, money, pickup, time } from '../src/config/rules.ts'
import { splitReward } from '../src/services/money.ts'

describe('the rules as written', () => {
  it('has the reward minimum of each category', () => {
    expect(Object.fromEntries(Object.entries(categories).map(([key, value]) => [key, value.minReward]))).toEqual({
      electronics: 500,
      light_electronics: 200,
      accessories: 150,
      id_card: 100,
      clothing: 100,
      books: 100,
      stationery: 50,
      other: 50,
    })
  })

  it('gives the finder 80 percent, rounded down, and the desk the rest', () => {
    expect(money.currency).toBe('KES')
    expect(splitReward(501, true)).toEqual({ amount: 501, finderShare: 400, deskShare: 101 })
    expect(splitReward(501, false)).toEqual({ amount: 101, finderShare: 0, deskShare: 101 })
  })

  it('hashes passwords at full cost, which setup.ts lowers for the other tests', async () => {
    vi.resetModules()
    const { auth } = await import('../src/config/rules.ts')
    expect(auth.bcryptCost).toBeGreaterThanOrEqual(12)
  })

  it('has its limits and periods', () => {
    expect(claims.maxOpenPerPerson).toBe(3)
    expect([pickup.codeDigits, pickup.maxTries]).toEqual([6, 5])
    expect(time).toMatchObject({
      reportExpiryHours: 48,
      approvalExpiryHours: 48,
      collectionFlagDays: 14,
      disposalAfterDays: 90,
    })
  })
})
