// Where a notification leads. Its words are in the dictionary.
import type { Claim, Notice } from './types.ts'

export function noticeTarget({ type, ref, claimId }: Notice, claims: Claim[] | undefined): string {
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
      return claims?.some((claim) => claim.id === claimId) ? `/claims/${claimId}` : '/desk'
    case 'claim_received':
    case 'claim_withdrawn':
    case 'claim_paid':
    case 'dispute_opened':
    case 'item_moved':
      return '/desk'
    case 'item_checked_in':
    case 'reward_released':
    case 'reward_waived':
    case 'item_disposed':
    case 'report_expired':
    case 'match_found':
      return `/items/${ref}`
  }
}
