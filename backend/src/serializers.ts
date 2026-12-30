// What each audience is sent. Every field is listed here; never return a whole document.
import type { ClaimDoc } from './models/Claim.ts'
import type { ItemDoc } from './models/Item.ts'
import type { UserDoc } from './models/User.ts'
import type { Audience } from './services/access.ts'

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

/** Another person as staff see them (name) or as an admin does (with contact details). */
export function person(user: UserDoc | null, audience: Audience) {
  if (!user) return null
  return audience === 'admin'
    ? { id: user.id, name: user.name, email: user.email, phone: user.phone }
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
    reporter: person(reporter, audience),
  }
}

const waiverOf = (waiver: ClaimDoc['waiver']) => waiver && { reason: waiver.reason, note: waiver.note }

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
) {
  return {
    id: claim.id,
    status: claim.status,
    createdAt: claim.createdAt,
    rejectReason: claim.rejectReason,
    rejectCode: claim.rejectCode,
    claimant: person(claimant, audience),
    waiverRequest: waiverOf(claim.waiverRequest),
    waiver: waiverOf(claim.waiver),
    lostReport: { ...ownerItem(lost), createdAt: lost.createdAt },
    // Facts about timing for staff to weigh. The app never judges the answers.
    reportedBeforeListing: item.listedAt != null && lost.createdAt < item.listedAt,
    /** The owner changed the report's words after the item became public. */
    editedAfterListing: item.listedAt != null && lost.editedAt != null && lost.editedAt > item.listedAt,
  }
}
