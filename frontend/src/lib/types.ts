// What the API sends. The lists are checked against the backend's in `i18n/en.test.ts`.

export const categories = [
  'electronics',
  'light_electronics',
  'accessories',
  'id_card',
  'clothing',
  'books',
  'stationery',
  'other',
] as const
export type Category = (typeof categories)[number]

export const locationKeys = [
  'main_library',
  'science_block',
  'cafeteria',
  'sports_complex',
  'admin_block',
  'lecture_hall',
  'student_centre',
  'parking_lot',
  'other',
] as const
export type LocationKey = (typeof locationKeys)[number]

export const itemStatuses = [
  'reported',
  'at_desk',
  'reserved',
  'ready_for_pickup',
  'returned',
  'expired',
  'withdrawn',
  'disposed',
  'searching',
  'matched',
  'closed',
] as const
export type ItemStatus = (typeof itemStatuses)[number]

export type ItemType = 'found' | 'lost'
export type Role = 'user' | 'staff' | 'admin'

export type ErrorCode =
  | 'NETWORK'
  | 'INTERNAL'
  | 'DB_UNAVAILABLE'
  | 'BAD_REQUEST'
  | 'VALIDATION'
  | 'REWARD_TOO_LOW'
  | 'UNAUTHENTICATED'
  | 'BAD_CREDENTIALS'
  | 'BANNED'
  | 'FORBIDDEN'
  | 'CONFLICT_OF_INTEREST'
  | 'CANNOT_CLAIM_OWN'
  | 'DEMO_ACCOUNT'
  | 'OWN_ACCOUNT'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'INVALID_STATE'
  | 'ITEM_NOT_AVAILABLE'
  | 'LOST_REPORT_UNAVAILABLE'
  | 'CATEGORY_MISMATCH'
  | 'ALREADY_CLAIMED'
  | 'CLAIM_REJECTED'
  | 'CLAIM_LIMIT'
  | 'REPORT_EXPIRED'
  | 'APPROVAL_EXPIRED'
  | 'PAYMENT_FAILED'
  | 'WAIVER_NOT_ALLOWED'
  | 'WRONG_CODE'
  | 'CODE_LOCKED'
  | 'DISPUTE_OPEN'
  | 'CLAIMS_OPEN'
  | 'TOO_EARLY'
  | 'UNSUPPORTED_PHOTO'
  | 'STORAGE_FULL'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'

export interface User {
  id: string
  name: string
  email: string
  phone?: string | null
  role: Role
  desk: string | null
}

/** An item as `GET /items` and `GET /items/:ref` send it. Fields past `walkIn` depend on `view`. */
export interface Item {
  view: 'public' | 'owner' | 'staff' | 'admin'
  ref: string
  type: ItemType
  status: ItemStatus
  category: Category
  campus: string
  location: LocationKey
  desk: string | null
  /** YYYY-MM-DD, the day on campus. */
  date: string
  /** Null for an ID card in public. */
  title: string | null
  description: string | null
  reward: number | null
  photo: string | null
  walkIn: boolean
  listedAt?: string | null
  expiresAt?: string | null
  /** For the person who reported it, and the desk. */
  exactSpot?: string
  details?: { contents: string; marks: string; lastSpot: string }
}

export type ClaimStatus =
  | 'pending'
  | 'approved'
  | 'paid'
  | 'collected'
  | 'rejected'
  | 'withdrawn'
  | 'expired'
  | 'refunded'

export type WaiverReason = 'id_card' | 'hardship'

/** A claim as `GET /me/claims` sends it to the person who made it. */
export interface Claim {
  id: string
  status: ClaimStatus
  createdAt: string
  rejectReason: string | null
  rejectCode: 'returned_to_other' | null
  paidAt: string | null
  expiresAt: string | null
  lostRef: string
  waiverRequest: { reason: WaiverReason; note?: string | null } | null
  waiver: { reason: WaiverReason; note?: string | null } | null
  dispute: { reason: string; resolution: 'refunded' | 'dismissed' | null; note: string | null } | null
  /** In its public form, whatever the item's status. */
  item: Omit<Item, 'view'>
  payment: { status: string; amount: number } | null
}

export type NotificationType =
  | 'item_checked_in'
  | 'claim_received'
  | 'claim_approved'
  | 'claim_rejected'
  | 'claim_withdrawn'
  | 'claim_paid'
  | 'claim_refunded'
  | 'item_returned'
  | 'reward_released'
  | 'code_reissued'
  | 'reward_waived'
  | 'dispute_opened'
  | 'dispute_resolved'
  | 'item_moved'
  | 'item_disposed'
  | 'report_expired'
  | 'claim_expired'
  | 'match_found'

export interface Notice {
  id: string
  type: NotificationType
  ref: string
  claimId: string | null
  read: boolean
  createdAt: string
}

export interface Desk {
  id: string
  campus: string
  name: string
  place: string
  hours: { days: number[]; open: string; close: string }
}

/** Another person: staff are sent the name; admins also the contact details, if not hidden. */
export interface Person {
  id?: string
  name: string
  email?: string | null
  phone?: string | null
}

/** An item as its desk is sent it. One the person found or is claiming comes without these. */
export interface DeskItem extends Item {
  privateMarks?: string
  disposable?: boolean
  reporter?: Person | null
}

/** A claim as the desk compares it with the item. */
export interface DeskClaim {
  id: string
  status: ClaimStatus
  createdAt: string
  rejectReason: string | null
  rejectCode: 'returned_to_other' | null
  claimant: Person | null
  /** They work at this desk, so could have read what it recorded. */
  claimantWorksHere: boolean
  waiverRequest: { reason: WaiverReason; note?: string | null } | null
  waiver: { reason: WaiverReason; note?: string | null } | null
  lostReport: Omit<Item, 'view'> & { createdAt: string }
  dispute: { reason: string; openedAt: string; resolution: 'refunded' | 'dismissed' | null; note: string | null } | null
  paidAt: string | null
  expiresAt: string | null
  payment: { status: string; amount: number; finderShare: number; deskShare: number } | null
  uncollected: boolean
  locked: boolean
  reportedBeforeListing: boolean
  editedAfterListing: boolean
}

export const queueViews = ['claims', 'incoming', 'pickup', 'shelf', 'disposal'] as const
export type QueueView = (typeof queueViews)[number]

export interface QueueRow extends DeskItem {
  /** The paid claim of an item waiting to be collected. */
  pickup: {
    claimId: string
    claimant: Person | null
    paidAt: string
    amount: number
    uncollected: boolean
    disputed: boolean
    locked: boolean
  } | null
  /** The claims waiting for a decision. */
  claims: { count: number; oldestAt: string; waiverAsked: boolean } | null
}

export interface AdminUser extends User {
  banned: boolean
  /** A shared demo account, which cannot be changed. */
  demo: boolean
  createdAt: string
}

type Money = { amount: number; finderShare: number; deskShare: number }

export interface Stats {
  found: Partial<Record<ItemStatus, number>>
  claims: Partial<Record<ClaimStatus, number>>
  /** Sums by the state of the payment. */
  money: Partial<Record<PaymentStatus, Money>>
  disputes: number
  uncollected: number
  disposable: number
  users: number
}

export type PaymentStatus = 'awaiting_payment' | 'escrowed' | 'released' | 'disputed' | 'refunded' | 'cancelled'

export interface LedgerRow extends Money {
  id: string
  claimId: string
  ref: string
  desk: string
  status: PaymentStatus
  payer: Person | null
  finder: Person | null
  createdAt: string
}

export interface DisputeRow {
  claimId: string
  ref: string
  desk: string
  reason: string
  openedAt: string
  claimant: Person | null
  amount: number
}

export interface AuditEntry {
  id: string
  action: string
  at: string
  actor: { id: string; name: string } | null
  ref: string | null
  deskId: string | null
  fromDeskId: string | null
  reason: string | null
}

export interface Meta {
  demo: boolean
  currency: string
  finderSharePercent: number
  /** A reference is the prefix, a dash and at least this many digits. */
  reference: { prefix: string; digits: number }
  categories: { key: Category; minReward: number }[]
  locations: LocationKey[]
  campuses: { key: string; name: string; locations: LocationKey[] }[]
  desks: Desk[]
  limits: {
    maxOpenClaims: number
    maxReward: number
    passwordMin: number
    photoMaxBytes: number
    photoMaxDimension: number
    reportExpiryHours: number
    approvalExpiryHours: number
    collectionFlagDays: number
    disposalAfterDays: number
    pickupCodeDigits: number
    text: {
      nameMax: number
      emailMax: number
      phoneMax: number
      titleMax: number
      descriptionMax: number
      detailMax: number
      spotMax: number
      reasonMax: number
      searchMax: number
    }
  }
}

export interface Feed {
  items: Item[]
  nextCursor: string | null
  /** On the first page only. */
  counts?: { found: number; lost: number }
}
