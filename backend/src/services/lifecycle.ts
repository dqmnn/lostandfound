// The only place where a status changes. Every change happens inside a transaction, names the
// status it expects in the update filter, and writes its audit entry and notifications.
// MongoDB may run a transaction again after a conflict: callbacks touch nothing but the database.
import mongoose, { type ClientSession, type Types } from 'mongoose'
import { claims, time } from '../config/rules.ts'
import { AppError } from '../errors.ts'
import { AuditLog } from '../models/AuditLog.ts'
import { Claim, type ClaimDoc } from '../models/Claim.ts'
import { nextReference } from '../models/Counter.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { Notification, type NotificationType } from '../models/Notification.ts'
import { Transaction } from '../models/Transaction.ts'
import { User, type UserDoc } from '../models/User.ts'
import { blockingClaimStatuses, openClaimStatuses, type ItemType } from '../models/statuses.ts'
import { assertMayDecide, assertOwner, audienceOf } from './access.ts'
import { splitReward } from './money.ts'
import { foundFields, lostFields, type FoundReport, type LostReport } from './reports.ts'

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000)

async function transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession()
  try {
    return await session.withTransaction(() => work(session))
  } finally {
    await session.endSession()
  }
}

/** Stops the transaction when the record was not in the expected state. */
function expectMoved<T>(result: T, code = 'INVALID_STATE'): NonNullable<T> {
  if (!result) throw new AppError(409, code)
  return result
}

const after = (session: ClientSession) => ({ session, returnDocument: 'after' as const })

async function audit(
  session: ClientSession,
  action: string,
  actor: UserDoc,
  item: Types.ObjectId,
  claim: Types.ObjectId | null = null,
) {
  await AuditLog.create([{ action, actor: actor._id, item, claim }], { session })
}

async function notify(
  session: ClientSession,
  users: Types.ObjectId[],
  type: NotificationType,
  item: Types.ObjectId,
  claim: Types.ObjectId | null = null,
) {
  if (!users.length) return
  await Notification.create(
    users.map((user) => ({ user, type, item, claim })),
    { session, ordered: true },
  )
}

async function deskStaff(session: ClientSession, desk: Types.ObjectId) {
  const staff = await User.find({ role: 'staff', desk, banned: false }).session(session)
  return staff.map((user) => user._id)
}

async function itemByRef(session: ClientSession, ref: string, type?: ItemType) {
  const item = await Item.findOne({ ref, ...(type && { type }) }).session(session)
  if (!item) throw new AppError(404, 'NOT_FOUND')
  return item
}

// Reports

export async function reportFound(user: UserDoc, report: FoundReport) {
  const fields = await foundFields(report)
  const ref = await nextReference()
  return transaction(async (session) => {
    const [item] = await Item.create(
      [
        {
          ...fields,
          ref,
          type: 'found',
          status: 'reported',
          reporter: user._id,
          expiresAt: hoursFromNow(time.reportExpiryHours),
        },
      ],
      { session },
    )
    await audit(session, 'report_found', user, item!._id)
    return item!
  })
}

export async function reportLost(user: UserDoc, report: LostReport) {
  const fields = await lostFields(report)
  const ref = await nextReference()
  return transaction(async (session) => {
    const [item] = await Item.create(
      [{ ...fields, ref, type: 'lost', status: 'searching', reporter: user._id }],
      { session },
    )
    await audit(session, 'report_lost', user, item!._id)
    return item!
  })
}

/** A finder changes their mind before hand-in. */
export function withdrawReport(user: UserDoc, ref: string) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref)
    await assertOwner(user, item, session)
    const moved = expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, type: 'found', status: 'reported' },
        { status: 'withdrawn', expiresAt: null },
        after(session),
      ),
    )
    await audit(session, 'report_withdrawn', user, item._id)
    return moved
  })
}

/** An owner closes a lost report that no claim is using. */
export function closeReport(user: UserDoc, ref: string) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref)
    await assertOwner(user, item, session)
    const moved = expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, type: 'lost', status: 'searching' },
        { status: 'closed' },
        after(session),
      ),
    )
    await audit(session, 'report_closed', user, item._id)
    return moved
  })
}

// Desk intake

export function checkIn(user: UserDoc, ref: string, privateMarks: string) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref, 'found')
    await assertMayDecide(user, item, session)
    const now = new Date()
    if (item.status === 'reported' && item.expiresAt! <= now) throw new AppError(409, 'REPORT_EXPIRED')

    const moved = expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'reported', expiresAt: { $gt: now } },
        { status: 'at_desk', listedAt: now, expiresAt: null, privateMarks },
        after(session),
      ),
    )
    await audit(session, 'item_checked_in', user, item._id)
    await notify(session, item.reporter ? [item.reporter] : [], 'item_checked_in', item._id)
    return moved
  })
}

// Claims

export type ClaimProof = { lostRef: string } | { lostReport: Omit<LostReport, 'category'> }

/** A lost report that this claim uses, marked as matched. */
async function takeLostReport(
  session: ClientSession,
  user: UserDoc,
  found: ItemDoc,
  proof: { lostRef: string } | { ref: string; fields: Awaited<ReturnType<typeof lostFields>> },
) {
  if ('fields' in proof) {
    const [lost] = await Item.create(
      [{ ...proof.fields, ref: proof.ref, type: 'lost', status: 'matched', reporter: user._id }],
      { session },
    )
    await audit(session, 'report_lost', user, lost!._id)
    return lost!
  }
  const lost = expectMoved(
    await Item.findOneAndUpdate(
      { ref: proof.lostRef, type: 'lost', reporter: user._id, status: 'searching' },
      { status: 'matched' },
      after(session),
    ),
    'LOST_REPORT_UNAVAILABLE',
  )
  if (lost.category !== found.category) throw new AppError(409, 'CATEGORY_MISMATCH')
  return lost
}

export async function createClaim(user: UserDoc, ref: string, proof: ClaimProof) {
  // Prepared first: the reference counter and campus lists stay outside the transaction.
  let prepared: Parameters<typeof takeLostReport>[3]
  if ('lostRef' in proof) {
    prepared = proof
  } else {
    const found = await Item.findOne({ ref, type: 'found' })
    if (!found || !(await audienceOf(user, found))) throw new AppError(404, 'NOT_FOUND')
    const fields = await lostFields({ ...proof.lostReport, category: found.category })
    prepared = { ref: await nextReference(), fields }
  }

  return transaction(async (session) => {
    // Writing to the person first makes their simultaneous claims run one after another.
    await User.updateOne({ _id: user._id }, { $inc: { claimSeq: 1 } }, { session })

    const found = await itemByRef(session, ref, 'found')
    if (!(await audienceOf(user, found, session))) throw new AppError(404, 'NOT_FOUND')
    if (found.reporter?.equals(user._id)) throw new AppError(403, 'CANNOT_CLAIM_OWN')

    const earlier = await Claim.findOne({
      item: found._id,
      claimant: user._id,
      status: { $in: blockingClaimStatuses },
    }).session(session)
    if (earlier) {
      throw new AppError(409, earlier.status === 'rejected' ? 'CLAIM_REJECTED' : 'ALREADY_CLAIMED')
    }

    // Writing to the item means an approval at the same moment cannot also go through.
    const stillListed = await Item.updateOne(
      { _id: found._id, status: 'at_desk' },
      { $inc: { claimSeq: 1 } },
      { session },
    )
    if (!stillListed.matchedCount) throw new AppError(409, 'ITEM_NOT_AVAILABLE')

    const open = await Claim.find({ claimant: user._id, status: { $in: openClaimStatuses } }).session(session)
    const slot = [...Array(claims.maxOpenPerPerson).keys()].find(
      (free) => !open.some((claim) => claim.slot === free),
    )
    if (slot === undefined) throw new AppError(409, 'CLAIM_LIMIT')

    const lost = await takeLostReport(session, user, found, prepared)
    const [claim] = await Claim.create(
      [{ item: found._id, claimant: user._id, lostItem: lost._id, slot }],
      { session },
    )
    await audit(session, 'claim_created', user, found._id, claim!._id)
    await notify(session, await deskStaff(session, found.desk!), 'claim_received', found._id, claim!._id)
    return { claim: claim!, item: found, lost }
  })
}

/** Returns a lost report to the search when its claim ends without a return. */
async function releaseLostReport(session: ClientSession, claim: ClaimDoc) {
  return expectMoved(
    await Item.findOneAndUpdate(
      { _id: claim.lostItem, status: 'matched' },
      { status: 'searching' },
      after(session),
    ),
  )
}

export function withdrawClaim(user: UserDoc, claimId: string) {
  return transaction(async (session) => {
    const claim = await Claim.findOne({ _id: claimId, claimant: user._id }).session(session)
    if (!claim) throw new AppError(404, 'NOT_FOUND')
    // Once paid, getting the money back is a refund or a dispute, not a withdrawal.
    if (claim.status !== 'pending' && claim.status !== 'approved') throw new AppError(409, 'INVALID_STATE')

    const moved = expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: claim.status },
        { status: 'withdrawn', expiresAt: null },
        after(session),
      ),
    )
    let item = await Item.findById(claim.item).session(session)
    if (claim.status === 'approved') {
      item = expectMoved(
        await Item.findOneAndUpdate(
          { _id: claim.item, status: 'reserved' },
          { status: 'at_desk' },
          after(session),
        ),
      )
      expectMoved(
        await Transaction.findOneAndUpdate(
          { claim: claim._id, status: 'awaiting_payment' },
          { status: 'cancelled' },
          after(session),
        ),
      )
    }
    const lost = await releaseLostReport(session, claim)
    await audit(session, 'claim_withdrawn', user, claim.item, claim._id)
    await notify(session, await deskStaff(session, item!.desk!), 'claim_withdrawn', claim.item, claim._id)
    return { claim: moved, item: item!, lost }
  })
}

/** The claim and its item, for someone who may decide on them. */
async function claimToDecide(session: ClientSession, user: UserDoc, claimId: string) {
  const claim = await Claim.findById(claimId).session(session)
  const item = claim && (await Item.findById(claim.item).session(session))
  // Claim ids are not guessable, so another desk's staff are simply told it is not there.
  if (!claim || !item || (user.role !== 'admin' && !user.desk?.equals(item.desk))) {
    throw new AppError(404, 'NOT_FOUND')
  }
  await assertMayDecide(user, item, session)
  if (claim.status !== 'pending') throw new AppError(409, 'INVALID_STATE')
  return { claim, item }
}

export function approveClaim(user: UserDoc, claimId: string) {
  return transaction(async (session) => {
    const { claim, item } = await claimToDecide(session, user, claimId)
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'at_desk' },
        { status: 'reserved' },
        after(session),
      ),
      'ITEM_NOT_AVAILABLE',
    )
    const approved = expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        {
          status: 'approved',
          decidedBy: user._id,
          decidedAt: new Date(),
          expiresAt: hoursFromNow(time.approvalExpiryHours),
        },
        after(session),
      ),
    )
    const lost = await Item.findById(claim.lostItem).session(session).orFail()
    const [payment] = await Transaction.create(
      [
        {
          claim: claim._id,
          item: item._id,
          desk: item.desk!,
          payer: claim.claimant,
          finder: item.reporter,
          status: 'awaiting_payment',
          ...splitReward(lost.reward!, item.reporter !== null),
        },
      ],
      { session },
    )
    await audit(session, 'claim_approved', user, item._id, claim._id)
    await notify(session, [claim.claimant], 'claim_approved', item._id, claim._id)
    return { claim: approved, payment: payment! }
  })
}

export function rejectClaim(user: UserDoc, claimId: string, reason: string) {
  return transaction(async (session) => {
    const { claim, item } = await claimToDecide(session, user, claimId)
    const rejected = expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        { status: 'rejected', rejectReason: reason, decidedBy: user._id, decidedAt: new Date() },
        after(session),
      ),
    )
    await releaseLostReport(session, claim)
    await audit(session, 'claim_rejected', user, item._id, claim._id)
    await notify(session, [claim.claimant], 'claim_rejected', item._id, claim._id)
    return { claim: rejected }
  })
}
