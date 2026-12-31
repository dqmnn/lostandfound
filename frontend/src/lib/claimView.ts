// What a claim means for the person who made it.
import { formatDayTime } from './format.ts'
import { t } from './i18n/index.ts'
import type { Claim, Meta } from './types.ts'

/** The claim that stands for this item. A withdrawn or expired one can be made again. */
export const claimOn = (claims: Claim[] | undefined, ref: string) =>
  claims?.find((claim) => claim.item.ref === ref && claim.status !== 'withdrawn' && claim.status !== 'expired')

export const deskName = (claim: Claim, meta: Meta) =>
  meta.desks.find((each) => each.id === claim.item.desk)?.name ?? t.claim.theDesk

export function claimSentence(claim: Claim, meta: Meta): string {
  const desk = deskName(claim, meta)
  switch (claim.status) {
    case 'pending':
      return claim.item.status === 'at_desk' ? t.claim.state.pending(desk) : t.claim.state.held
    case 'approved':
      return t.claim.state.approved(claim.expiresAt ? formatDayTime(claim.expiresAt) : '')
    case 'paid':
      return claim.payment?.status === 'disputed' ? t.claim.state.disputed : t.claim.state.paid(desk)
    case 'rejected':
      return claim.rejectCode === 'returned_to_other'
        ? t.claim.state.returnedToOther
        : t.claim.state.rejected(claim.rejectReason ?? '')
    case 'collected':
    case 'withdrawn':
    case 'expired':
    case 'refunded':
      return t.claim.state[claim.status]
  }
}
