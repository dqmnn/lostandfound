// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatDay, formatDayTime, formatHours, formatKes, formatRelativeDay } from './format.ts'

const now = new Date('2026-12-31T22:30:00Z') // Already 1 January on campus.

describe('dates and amounts', () => {
  it('uses the day on campus, and names the year only when it differs', () => {
    expect(formatRelativeDay('2027-01-01', 'en', now)).toBe('Today')
    expect(formatRelativeDay('2026-12-31', 'en', now)).toBe('Yesterday')
    expect(formatDay('2026-12-28', 'en', now)).toBe('Mon 28 Dec 2026')
    expect(formatDay('2027-01-04', 'en', now)).toBe('Mon 4 Jan')
  })

  it('writes times, amounts and desk hours', () => {
    expect(formatDayTime('2026-01-16T06:40:00Z')).toBe('Friday, 9:40')
    expect(formatKes(100_000)).toBe('KES 100,000')
    expect(formatHours({ days: [1, 2, 3, 4, 5], open: '08:00', close: '17:00' })).toBe('Mon to Fri, 8:00 to 17:00')
    expect(formatHours({ days: [6, 1], open: '09:00', close: '12:30' })).toBe('Mon and Sat, 9:00 to 12:30')
  })
})
