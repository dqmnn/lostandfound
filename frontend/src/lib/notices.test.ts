// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { noticeTarget } from './notices.ts'
import type { Claim, Notice } from './types.ts'

const notice = (type: Notice['type']): Notice => ({
  id: 'n1',
  type,
  ref: 'LF-0001',
  claimId: 'c1',
  read: false,
  createdAt: '2026-01-15T09:00:00Z',
})

describe('where a notification leads', () => {
  it.each(['claim_received', 'claim_withdrawn', 'claim_paid', 'item_moved'] as const)(
    'is the item at the desk for %s',
    (type) => expect(noticeTarget(notice(type), [], 'staff')).toBe('/desk/items/LF-0001'),
  )

  it('is the disputes for an admin, and the item for staff', () => {
    expect(noticeTarget(notice('dispute_opened'), [], 'admin')).toBe('/admin/disputes')
    expect(noticeTarget(notice('dispute_opened'), [], 'staff')).toBe('/desk/items/LF-0001')
  })

  it('tells an expired approval apart for the claimant and the desk', () => {
    expect(noticeTarget(notice('claim_expired'), [{ id: 'c1' } as Claim], 'user')).toBe('/claims/c1')
    expect(noticeTarget(notice('claim_expired'), [], 'staff')).toBe('/desk/items/LF-0001')
  })
})
