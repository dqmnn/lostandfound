// Where a notification leads. Its words are in the dictionary.
import type { Claim, Notice, Role } from './types.ts'

export function noticeTarget(
  { type, ref, claimId }: Notice,
  claims: Claim[] | undefined,
  role: Role | undefined,
): string {
  const atDesk = `/desk/items/${ref}`
  switch (type) {
    case 'claim_approved':
    case 'claim_rejected':
    case 'claim_refunded':
    case 'item_returned':
    case 'code_reissued':
    case 'dispute_resolved':
      return claimId ? `/claims/${claimId}` : '/mine'
    // Told both to the claimant and to the desk.
    case 'claim_expired':
      return claims?.some((claim) => claim.id === claimId) ? `/claims/${claimId}` : atDesk
    // An admin decides it; staff see on the item that it is on hold.
    case 'dispute_opened':
      return role === 'admin' ? '/admin/disputes' : atDesk
    case 'claim_received':
    case 'claim_withdrawn':
    case 'claim_paid':
    case 'item_moved':
      return atDesk
    case 'item_checked_in':
    case 'reward_released':
    case 'reward_waived':
    case 'item_disposed':
    case 'report_expired':
    case 'match_found':
      return `/items/${ref}`
  }
}
