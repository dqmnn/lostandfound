// Every status in the app. Only services/lifecycle.ts changes one.

export const roles = ['user', 'staff', 'admin'] as const
export type Role = (typeof roles)[number]

export const itemTypes = ['found', 'lost'] as const
export type ItemType = (typeof itemTypes)[number]

export const foundStatuses = [
  'reported',
  'at_desk',
  'reserved',
  'ready_for_pickup',
  'returned',
  'expired',
  'withdrawn',
  'disposed',
] as const

export const lostStatuses = ['searching', 'matched', 'returned', 'closed'] as const

export type ItemStatus = (typeof foundStatuses)[number] | (typeof lostStatuses)[number]
export const itemStatuses: ItemStatus[] = [...new Set<ItemStatus>([...foundStatuses, ...lostStatuses])]

export const claimStatuses = [
  'pending',
  'approved',
  'paid',
  'collected',
  'rejected',
  'withdrawn',
  'expired',
  'refunded',
] as const
export type ClaimStatus = (typeof claimStatuses)[number]

/** Claims still under way. They count towards the limit per person. */
export const openClaimStatuses: ClaimStatus[] = ['pending', 'approved', 'paid']

/** A person with a claim in one of these cannot claim the same item again. */
export const blockingClaimStatuses: ClaimStatus[] = [
  ...openClaimStatuses,
  'collected',
  'rejected',
  'refunded',
]

/** Why the system, not a person, rejected a claim. */
export const rejectCodes = ['returned_to_other'] as const

export const transactionStatuses = [
  'awaiting_payment',
  'escrowed',
  'released',
  'disputed',
  'refunded',
  'cancelled',
] as const
export type TransactionStatus = (typeof transactionStatuses)[number]
