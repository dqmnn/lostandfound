// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  formatAgo,
  formatDay,
  formatDayTime,
  formatHours,
  formatKes,
  formatMoment,
  formatRelativeDay,
  formatShortDay,
  formatSpan,
} from './format.ts'

const now = new Date('2026-12-31T22:30:00Z') // Already 1 January on campus.

describe('dates and amounts', () => {
  it('uses the day on campus, and names the year only when it differs', () => {
    expect(formatRelativeDay('2027-01-01', 'en', now)).toBe('Today')
    expect(formatShortDay('2027-01-01', 'en', now)).toBe('today')
    expect(formatShortDay('2026-10-14', 'en', now)).toBe('14\u00a0Oct\u00a02026')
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

  it('writes them in Swahili, on a 24-hour clock', () => {
    expect(formatDay('2027-01-04', 'sw', now)).toBe('Jumatatu 4 Jan')
    expect(formatMoment('2026-09-04T11:05:00Z', 'sw', new Date('2026-09-05T09:00:00Z'))).toBe('Ijumaa 4 Sep, 14:05')
    expect(formatDayTime('2026-01-16T06:40:00Z', 'sw')).toBe('Ijumaa, 09:40')
    expect(formatHours({ days: [1], open: '08:00', close: '17:00' }, 'sw')).toContain('08:00')
    expect(formatKes(100_000, 'sw')).toBe('KES 100,000')
  })

  it('says how long ago, agreeing with the number', () => {
    const before = (ms: number) => new Date(now.getTime() - ms).toISOString()

    expect(formatAgo(before(10_000), 'en', now)).toBe('1 minute ago')
    expect(formatAgo(before(2 * 3_600_000), 'en', now)).toBe('2 hours ago')
    expect(formatAgo(before(86_400_000), 'sw', now)).toBe('siku 1 iliyopita')
    expect(formatAgo(before(2 * 3_600_000), 'sw', now)).toBe('saa 2 zilizopita')
    expect(formatSpan(5 * 60_000, 'sw')).toBe('dakika 5')
  })
})
