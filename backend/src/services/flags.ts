// Things worked out when a record is read. They are not statuses.
import { time } from '../config/rules.ts'

export const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000)

/** Paid, or waived, and still at the desk after too long: staff may refund. */
export const isUncollected = (claim: { status: string; paidAt?: Date | null }, now = new Date()) =>
  claim.status === 'paid' && claim.paidAt != null && claim.paidAt <= daysBefore(now, time.collectionFlagDays)

/** Long enough at a desk for an admin to mark it for disposal, unless someone is claiming it. */
export const isDisposable = (item: { status: string; listedAt?: Date | null }, now = new Date()) =>
  item.status === 'at_desk' && item.listedAt != null && item.listedAt <= daysBefore(now, time.disposalAfterDays)
