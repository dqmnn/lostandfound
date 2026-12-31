// What each audience is sent. Every field is listed here; never return a whole document.
import { pickup as codeRules } from './config/rules.ts'
import type { ClaimDoc } from './models/Claim.ts'
import type { ItemDoc } from './models/Item.ts'
import type { UserDoc } from './models/User.ts'
import { worksAt, type Audience } from './services/access.ts'
import { isDisposable, isUncollected } from './services/flags.ts'

export const day = (date: Date) => date.toISOString().slice(0, 10)

export function publicUser(user: UserDoc) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    desk: user.desk?.toString() ?? null,
  }
}

/** Null for someone who registered on the public demo, where anyone can be an admin. */
const contactOf = (user: UserDoc) =>
  user.contactHidden ? { email: null, phone: null } : { email: user.email, phone: user.phone }

/** Another person as staff see them (name) or as an admin does (with contact details). */
export function person(user: UserDoc | null, audience: Audience) {
  if (!user) return null
  return audience === 'admin'
    ? { id: user.id, name: user.name, ...contactOf(user) }
    : { name: user.name }
}

/** A title of null means "an ID card": the web app supplies the words. */
function publicItem(item: ItemDoc) {
  const idCard = item.category === 'id_card'
  return {
    ref: item.ref,
    type: item.type,
    status: item.status,
    category: item.category,
    campus: item.campus,
    location: item.location,
    desk: item.desk?.toString() ?? null,
    date: day(item.date),
    title: idCard ? null : item.title,
    description: item.type === 'lost' && !idCard ? item.description : null,
    reward: item.type === 'lost' ? item.reward : null,
    /** `GET /photos/:id`. An ID card has no public photo. */
    photo: idCard ? null : (item.photo?.toString() ?? null),
    /** The finder has no account, so an owner pays the desk's share only. */
    walkIn: item.type === 'found' && item.reporter === null,
  }
}

function ownerItem(item: ItemDoc) {
  return {
    ...publicItem(item),
    title: item.title,
    description: item.description,
    exactSpot: item.exactSpot,
    photo: item.photo?.toString() ?? null,
    details: {
      contents: item.details?.contents ?? '',
      marks: item.details?.marks ?? '',
      lastSpot: item.details?.lastSpot ?? '',
    },
    listedAt: item.listedAt,
    expiresAt: item.expiresAt,
  }
}

/** `reporter` is shown to staff and admins only. */
export function serializeItem(item: ItemDoc, audience: Audience, reporter: UserDoc | null = null) {
  if (audience === 'public') return { view: audience, ...publicItem(item) }
  if (audience === 'owner') return { view: audience, ...ownerItem(item) }
  return {
    view: audience,
    ...ownerItem(item),
    privateMarks: item.privateMarks,
    disposable: isDisposable(item),
    reporter: person(reporter, audience),
  }
}

const waiverOf = (waiver: ClaimDoc['waiver']) => waiver && { reason: waiver.reason, note: waiver.note }

const disputeOf = (dispute: ClaimDoc['dispute']) =>
  dispute && {
    reason: dispute.reason,
    openedAt: dispute.openedAt,
    resolvedAt: dispute.resolvedAt,
    resolution: dispute.resolution,
    note: dispute.note,
  }

type Payment = { status: string; amount: number; finderShare: number; deskShare: number }

/** The claims waiting for a decision, as the desk's list counts them. */
export function pendingRow(claims: ClaimDoc[]) {
  if (!claims.length) return null
  return {
    count: claims.length,
    oldestAt: new Date(Math.min(...claims.map((claim) => claim.createdAt.getTime()))),
    waiverAsked: claims.some((claim) => claim.waiverRequest?.reason),
  }
}

/** A claim waiting to be collected, as the desk's list shows it. */
export function pickupRow(claim: ClaimDoc, payment: Payment, claimant: UserDoc | null, audience: Audience) {
  return {
    claimId: claim.id,
    claimant: person(claimant, audience),
    paidAt: claim.paidAt,
    amount: payment.amount,
    uncollected: isUncollected(claim),
    disputed: payment.status === 'disputed',
    locked: claim.pickupTries >= codeRules.maxTries,
  }
}

/** A claim as the person who made it sees it. The item stays in its public form. */
export function ownClaim(
  claim: ClaimDoc,
  item: ItemDoc,
  lost: ItemDoc,
  payment: { status: string; amount: number } | null = null,
) {
  return {
    id: claim.id,
    status: claim.status,
    createdAt: claim.createdAt,
    rejectReason: claim.rejectReason,
    rejectCode: claim.rejectCode,
    paidAt: claim.paidAt,
    expiresAt: claim.expiresAt,
    lostRef: lost.ref,
    waiverRequest: waiverOf(claim.waiverRequest),
    waiver: waiverOf(claim.waiver),
    dispute: disputeOf(claim.dispute),
    item: publicItem(item),
    payment: payment && { status: payment.status, amount: payment.amount },
  }
}

/** A claim as the desk compares it with the item. */
export function deskClaim(
  claim: ClaimDoc,
  item: ItemDoc,
  lost: ItemDoc,
  claimant: UserDoc | null,
  audience: Audience,
  payment: Payment | null,
) {
  return {
    id: claim.id,
    status: claim.status,
    createdAt: claim.createdAt,
    rejectReason: claim.rejectReason,
    rejectCode: claim.rejectCode,
    claimant: person(claimant, audience),
    /** The claimant works at this desk, so they could have read what it recorded. */
    claimantWorksHere: claimant !== null && worksAt(claimant, item),
    waiverRequest: waiverOf(claim.waiverRequest),
    waiver: waiverOf(claim.waiver),
    lostReport: { ...ownerItem(lost), createdAt: lost.createdAt },
    dispute: disputeOf(claim.dispute),
    paidAt: claim.paidAt,
    /** When an approval ends if nothing is paid. */
    expiresAt: claim.expiresAt,
    payment: payment && {
      status: payment.status,
      amount: payment.amount,
      finderShare: payment.finderShare,
      deskShare: payment.deskShare,
    },
    uncollected: isUncollected(claim),
    locked: claim.status === 'paid' && claim.pickupTries >= codeRules.maxTries,
    // Facts about timing for staff to weigh. The app never judges the answers.
    reportedBeforeListing: item.listedAt != null && lost.createdAt < item.listedAt,
    /** The owner changed the report's words after the item became public. */
    editedAfterListing: item.listedAt != null && lost.editedAt != null && lost.editedAt > item.listedAt,
  }
}

type Id = { toString(): string } | null | undefined

export function notification(
  row: { _id: Id; type: string; claim?: Id; read: boolean; createdAt: Date },
  ref: string,
) {
  return {
    id: row._id!.toString(),
    type: row.type,
    ref,
    claimId: row.claim?.toString() ?? null,
    read: row.read,
    createdAt: row.createdAt,
  }
}

export function auditEntry(
  row: {
    _id: Id
    action: string
    createdAt: Date
    claim?: Id
    user?: Id
    desk?: Id
    fromDesk?: Id
    reason?: string | null
  },
  actor: UserDoc | null,
  ref: string | null,
) {
  return {
    id: row._id!.toString(),
    action: row.action,
    at: row.createdAt,
    actor: actor && { id: actor.id, name: actor.name },
    ref,
    claimId: row.claim?.toString() ?? null,
    userId: row.user?.toString() ?? null,
    deskId: row.desk?.toString() ?? null,
    fromDeskId: row.fromDesk?.toString() ?? null,
    reason: row.reason ?? null,
  }
}

export function adminUser(user: UserDoc) {
  return { ...publicUser(user), ...contactOf(user), banned: user.banned, demo: user.demo, createdAt: user.createdAt }
}

export function adminDesk(desk: {
  _id: Id
  campus: string
  name: string
  place: string
  hours?: { days: number[]; open: string; close: string } | null
}) {
  const { days, open, close } = desk.hours!
  return {
    id: desk._id!.toString(),
    campus: desk.campus,
    name: desk.name,
    place: desk.place,
    hours: { days: [...days], open, close },
  }
}

export function ledgerRow(
  row: {
    _id: Id
    claim: Id
    desk: Id
    status: string
    amount: number
    finderShare: number
    deskShare: number
    createdAt: Date
    updatedAt: Date
  },
  ref: string,
  payer: UserDoc | null,
  finder: UserDoc | null,
) {
  return {
    id: row._id!.toString(),
    claimId: row.claim!.toString(),
    ref,
    desk: row.desk!.toString(),
    status: row.status,
    amount: row.amount,
    finderShare: row.finderShare,
    deskShare: row.deskShare,
    payer: person(payer, 'admin'),
    finder: person(finder, 'admin'),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export function disputeRow(claim: ClaimDoc, item: ItemDoc, claimant: UserDoc | null, amount: number) {
  return {
    claimId: claim.id,
    ref: item.ref,
    desk: item.desk!.toString(),
    reason: claim.dispute!.reason,
    openedAt: claim.dispute!.openedAt,
    claimant: person(claimant, 'admin'),
    amount,
  }
}
