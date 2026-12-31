import type { ClientSession, Types } from 'mongoose'
import { AppError } from '../errors.ts'
import { Claim } from '../models/Claim.ts'
import type { ItemDoc } from '../models/Item.ts'
import type { UserDoc } from '../models/User.ts'

/** How much of an item somebody may see. */
export type Audience = 'public' | 'owner' | 'staff' | 'admin'

/** The status in which each type of item appears in the public feed. */
export const listedStatus = { found: 'at_desk', lost: 'searching' } as const

const same = (a: Types.ObjectId | null | undefined, b: Types.ObjectId) => a?.equals(b) === true

const hasClaimed = async (user: UserDoc, item: ItemDoc, session: ClientSession | null) =>
  item.type === 'found' &&
  (await Claim.exists({ item: item._id, claimant: user._id }).session(session)) !== null

export const worksAt = (user: UserDoc, item: ItemDoc) =>
  user.role === 'admin' || (user.role === 'staff' && item.desk !== null && same(user.desk, item.desk!))

/**
 * Null means the item must look as if it does not exist. Someone who has claimed an item sees
 * only what the public sees, even when they are staff, so they cannot read what would prove it.
 */
export async function audienceOf(
  user: UserDoc | undefined,
  item: ItemDoc,
  session: ClientSession | null = null,
): Promise<Audience | null> {
  const listed = item.status === listedStatus[item.type]
  if (user) {
    if (same(item.reporter, user._id)) return 'owner'
    if (await hasClaimed(user, item, session)) return 'public'
    if (worksAt(user, item)) return user.role === 'admin' ? 'admin' : 'staff'
  }
  return listed ? 'public' : null
}

const hidden = () => new AppError(404, 'NOT_FOUND')

/** For check-in and claim decisions: desk staff or an admin with no interest in the item. */
export async function assertMayDecide(user: UserDoc, item: ItemDoc, session: ClientSession | null = null) {
  if (!worksAt(user, item)) {
    throw (await audienceOf(user, item, session)) ? new AppError(403, 'FORBIDDEN') : hidden()
  }
  if (same(item.reporter, user._id) || (await hasClaimed(user, item, session))) {
    throw new AppError(403, 'CONFLICT_OF_INTEREST')
  }
}

/** For what only the person who reported the item may do. */
export async function assertOwner(user: UserDoc, item: ItemDoc, session: ClientSession | null = null) {
  const audience = await audienceOf(user, item, session)
  if (audience !== 'owner') throw audience ? new AppError(403, 'FORBIDDEN') : hidden()
}
