// The only place where a status changes. Every change happens inside a transaction, names the
// status it expects in the update filter, and writes its audit entry and notifications.
// Money is moved by the payment provider outside these transactions (services/checkout.ts).
import { randomInt } from 'node:crypto'
import type { ClientSession, Types } from 'mongoose'
import { claims, pickup, time, type Category, type WaiverReason } from '../config/rules.ts'
import { transaction } from '../db.ts'
import { AppError } from '../errors.ts'
import { Claim, type ClaimDoc } from '../models/Claim.ts'
import { Desk } from '../models/Desk.ts'
import { nextReference } from '../models/Counter.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { Transaction } from '../models/Transaction.ts'
import { User, type UserDoc } from '../models/User.ts'
import { blockingClaimStatuses, openClaimStatuses, type ItemType } from '../models/statuses.ts'
import { assertMayDecide, assertOwner, audienceOf } from './access.ts'
import { isDisposable } from './flags.ts'
import { ownersToTell } from './matching.ts'
import { splitReward } from './money.ts'
import { attachPhoto, detachPhoto } from './photos.ts'
import { audit, deskStaff, notify } from './records.ts'
import { foundFields, lostFields, type FoundReport, type LostReport } from './reports.ts'

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000)

/** Stops the transaction when the record was not in the expected state. */
function expectMoved<T>(result: T, code = 'INVALID_STATE'): NonNullable<T> {
  if (!result) throw new AppError(409, code)
  return result
}

const after = (session: ClientSession) => ({ session, returnDocument: 'after' as const })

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
    if (item!.photo) await attachPhoto(session, user, item!.photo, item!._id)
    await audit(session, 'report_found', user, { item: item!._id })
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
    if (item!.photo) await attachPhoto(session, user, item!.photo, item!._id)
    await audit(session, 'report_lost', user, { item: item!._id })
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
    await audit(session, 'report_withdrawn', user, { item: item._id })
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
    await audit(session, 'report_closed', user, { item: item._id })
    return moved
  })
}

// Desk intake

export interface Intake {
  privateMarks: string
  /** The photo the desk takes. It replaces whatever the finder sent. */
  photoId: string
}

export function checkIn(user: UserDoc, ref: string, { privateMarks, photoId }: Intake) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref, 'found')
    await assertMayDecide(user, item, session)
    const now = new Date()
    if (item.status === 'reported' && item.expiresAt! <= now) throw new AppError(409, 'REPORT_EXPIRED')

    const moved = expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'reported', expiresAt: { $gt: now } },
        { status: 'at_desk', listedAt: now, expiresAt: null, privateMarks, photo: photoId },
        after(session),
      ),
    )
    await attachPhoto(session, user, moved.photo!, item._id)
    await detachPhoto(session, item.photo)
    await audit(session, 'item_checked_in', user, { item: item._id })
    await notify(session, item.reporter ? [item.reporter] : [], 'item_checked_in', item._id)
    await notify(session, await ownersToTell(moved, session), 'match_found', item._id)
    return moved
  })
}

/** A finder with no account hands an item straight to the desk, so it is listed at once. */
export async function logWalkIn(user: UserDoc, report: FoundReport & Intake) {
  const { privateMarks } = report
  if (user.role !== 'admin' && !user.desk?.equals(report.desk)) throw new AppError(403, 'FORBIDDEN')
  const fields = await foundFields(report)
  const ref = await nextReference()
  return transaction(async (session) => {
    const [item] = await Item.create(
      [
        {
          ...fields,
          ref,
          type: 'found',
          status: 'at_desk',
          reporter: null,
          loggedBy: user._id,
          privateMarks,
          listedAt: new Date(),
        },
      ],
      { session },
    )
    await attachPhoto(session, user, item!.photo!, item!._id)
    await audit(session, 'walk_in_logged', user, { item: item!._id })
    await notify(session, await ownersToTell(item!, session), 'match_found', item!._id)
    return item!
  })
}

// Claims

export interface Waiver {
  reason: WaiverReason
  note?: string | undefined
}

function assertWaiverFits(waiver: Waiver | undefined, category: Category) {
  if (waiver?.reason === 'id_card' && category !== 'id_card') throw new AppError(409, 'WAIVER_NOT_ALLOWED')
}

export type ClaimProof = ({ lostRef: string } | { lostReport: Omit<LostReport, 'category'> }) & {
  waiver?: Waiver | undefined
}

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
    if (lost!.photo) await attachPhoto(session, user, lost!.photo, lost!._id)
    await audit(session, 'report_lost', user, { item: lost!._id })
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

    assertWaiverFits(proof.waiver, found.category)
    const lost = await takeLostReport(session, user, found, prepared)
    const [claim] = await Claim.create(
      [{ item: found._id, claimant: user._id, lostItem: lost._id, slot, waiverRequest: proof.waiver }],
      { session },
    )
    await audit(session, 'claim_created', user, { item: found._id, claim: claim!._id })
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
    await audit(session, 'claim_withdrawn', user, { item: claim.item, claim: claim._id })
    await notify(session, await deskStaff(session, item!.desk!), 'claim_withdrawn', claim.item, claim._id)
    return { claim: moved, item: item!, lost }
  })
}

/** The claim and its item, for someone who may act on them. */
async function claimAtDesk(session: ClientSession, user: UserDoc, claimId: string) {
  const claim = await Claim.findById(claimId).session(session)
  const item = claim && (await Item.findById(claim.item).session(session))
  // Claim ids are not guessable, so another desk's staff are simply told it is not there.
  if (!claim || !item || (user.role !== 'admin' && !user.desk?.equals(item.desk))) {
    throw new AppError(404, 'NOT_FOUND')
  }
  await assertMayDecide(user, item, session)
  return { claim, item }
}

async function claimToDecide(session: ClientSession, user: UserDoc, claimId: string) {
  const found = await claimAtDesk(session, user, claimId)
  if (found.claim.status !== 'pending') throw new AppError(409, 'INVALID_STATE')
  return found
}

/** A waived claim has nothing to pay, so it goes straight to the state a paid one reaches. */
export function approveClaim(user: UserDoc, claimId: string, waiver?: Waiver) {
  return transaction(async (session) => {
    const { claim, item } = await claimToDecide(session, user, claimId)
    assertWaiverFits(waiver, item.category)
    const now = new Date()
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'at_desk' },
        { status: waiver ? 'ready_for_pickup' : 'reserved' },
        after(session),
      ),
      'ITEM_NOT_AVAILABLE',
    )
    const approved = expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        {
          decidedBy: user._id,
          decidedAt: now,
          ...(waiver
            ? { status: 'paid', paidAt: now, pickupCode: newPickupCode(), waiver }
            : { status: 'approved', expiresAt: hoursFromNow(time.approvalExpiryHours) }),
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
          ...(waiver
            ? { status: 'escrowed', amount: 0, finderShare: 0, deskShare: 0 }
            : { status: 'awaiting_payment', ...splitReward(lost.reward!, item.reporter !== null) }),
        },
      ],
      { session },
    )
    const about = { item: item._id, claim: claim._id }
    await audit(session, 'claim_approved', user, about)
    await notify(session, [claim.claimant], 'claim_approved', item._id, claim._id)
    if (waiver) {
      await audit(session, 'reward_waived', user, { ...about, reason: waiver.reason })
      await notify(session, item.reporter ? [item.reporter] : [], 'reward_waived', item._id, claim._id)
    }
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
    await audit(session, 'claim_rejected', user, { item: item._id, claim: claim._id })
    await notify(session, [claim.claimant], 'claim_rejected', item._id, claim._id)
    return { claim: rejected }
  })
}

// Money and pickup

export const newPickupCode = () =>
  String(randomInt(10 ** pickup.codeDigits)).padStart(pickup.codeDigits, '0')

/**
 * The provider has the money: the claim is paid and the item waits for collection.
 * Running it again for a paid claim changes nothing.
 */
export function confirmPayment(claimId: string, providerRef: string) {
  return transaction(async (session) => {
    const claim = await Claim.findById(claimId).session(session).orFail()
    if (claim.status === 'paid') return

    const now = new Date()
    if (claim.status !== 'approved') throw new AppError(409, 'INVALID_STATE')
    const paid = await Claim.findOneAndUpdate(
      { _id: claim._id, status: 'approved', expiresAt: { $gt: now } },
      { status: 'paid', paidAt: now, expiresAt: null, pickupCode: newPickupCode(), pickupTries: 0 },
      after(session),
    )
    expectMoved(paid, 'APPROVAL_EXPIRED')
    const item = expectMoved(
      await Item.findOneAndUpdate(
        { _id: claim.item, status: 'reserved' },
        { status: 'ready_for_pickup' },
        after(session),
      ),
    )
    expectMoved(
      await Transaction.findOneAndUpdate(
        { claim: claim._id, status: 'awaiting_payment' },
        { status: 'escrowed', providerRef },
        after(session),
      ),
    )
    const claimant = await User.findById(claim.claimant).session(session).orFail()
    await audit(session, 'claim_paid', claimant, { item: item._id, claim: claim._id })
    await notify(session, await deskStaff(session, item.desk!), 'claim_paid', item._id, claim._id)
  })
}

/** Full refund of a paid claim, and the item is listed again. */
async function refundPaidClaim(
  session: ClientSession,
  actor: UserDoc,
  claim: ClaimDoc,
  reason: string,
  from: 'escrowed' | 'disputed',
) {
  expectMoved(
    await Claim.findOneAndUpdate(
      { _id: claim._id, status: 'paid' },
      { status: 'refunded', pickupCode: null },
      after(session),
    ),
  )
  expectMoved(
    await Transaction.findOneAndUpdate(
      { claim: claim._id, status: from },
      { status: 'refunded', providerPending: true },
      after(session),
    ),
    from === 'escrowed' ? 'DISPUTE_OPEN' : 'INVALID_STATE',
  )
  expectMoved(
    await Item.findOneAndUpdate(
      { _id: claim.item, status: 'ready_for_pickup' },
      { status: 'at_desk' },
      after(session),
    ),
  )
  await releaseLostReport(session, claim)
  await audit(session, 'claim_refunded', actor, { item: claim.item, claim: claim._id, reason })
  await notify(session, [claim.claimant], 'claim_refunded', claim.item, claim._id)
}

/** A desk refund: the wrong item at the counter, or nobody came. Refunding twice refunds once. */
export function refundClaim(user: UserDoc, claimId: string, reason: string) {
  return transaction(async (session) => {
    const { claim } = await claimAtDesk(session, user, claimId)
    if (claim.status !== 'refunded') await refundPaidClaim(session, user, claim, reason, 'escrowed')
  })
}

/** A new code, with a clean count of wrong tries. The desk is never shown it. */
export function reissueCode(user: UserDoc, claimId: string) {
  return transaction(async (session) => {
    const { claim, item } = await claimAtDesk(session, user, claimId)
    if (claim.status !== 'paid') throw new AppError(409, 'INVALID_STATE')
    const payment = await Transaction.findOne({ claim: claim._id }).session(session).orFail()
    if (payment.status === 'disputed') throw new AppError(409, 'DISPUTE_OPEN')
    expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'paid' },
        { pickupCode: newPickupCode(), pickupTries: 0 },
        after(session),
      ),
    )
    await audit(session, 'code_reissued', user, { item: item._id, claim: claim._id })
    await notify(session, [claim.claimant], 'code_reissued', item._id, claim._id)
  })
}

/** The item has gone to its owner, so everyone else who claimed it is told. */
async function rejectHeldClaims(session: ClientSession, item: ItemDoc) {
  const held = await Claim.find({ item: item._id, status: 'pending' }).session(session)
  for (const claim of held) {
    expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        { status: 'rejected', rejectCode: 'returned_to_other', decidedAt: new Date() },
        after(session),
      ),
    )
    await releaseLostReport(session, claim)
    await audit(session, 'claim_rejected', null, { item: item._id, claim: claim._id })
    await notify(session, [claim.claimant], 'claim_rejected', item._id, claim._id)
  }
}

/**
 * Checks the code at the desk and hands the item over. A wrong try is returned, not thrown:
 * throwing would undo the count. Every try writes the claim, so tries made at once queue up.
 */
export async function handOver(user: UserDoc, ref: string, code: string) {
  const result = await transaction(async (session) => {
    const item = await itemByRef(session, ref, 'found')
    await assertMayDecide(user, item, session)
    if (item.status !== 'ready_for_pickup') throw new AppError(409, 'INVALID_STATE')
    const claim = await Claim.findOne({ item: item._id, status: 'paid' })
      .select('+pickupCode')
      .session(session)
      .orFail()
    const payment = await Transaction.findOne({ claim: claim._id }).session(session).orFail()
    if (payment.status === 'disputed') throw new AppError(409, 'DISPUTE_OPEN')
    if (claim.pickupTries >= pickup.maxTries) throw new AppError(409, 'CODE_LOCKED')

    if (claim.pickupCode !== code) {
      expectMoved(
        await Claim.findOneAndUpdate(
          { _id: claim._id, status: 'paid', pickupTries: { $lt: pickup.maxTries } },
          { $inc: { pickupTries: 1 } },
          after(session),
        ),
      )
      await audit(session, 'pickup_code_wrong', user, { item: item._id, claim: claim._id })
      return { triesLeft: pickup.maxTries - claim.pickupTries - 1 }
    }

    expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'paid' },
        { status: 'collected', pickupCode: null },
        after(session),
      ),
    )
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'ready_for_pickup' },
        { status: 'returned' },
        after(session),
      ),
    )
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: claim.lostItem, status: 'matched' },
        { status: 'returned' },
        after(session),
      ),
    )
    expectMoved(
      await Transaction.findOneAndUpdate(
        { claim: claim._id, status: 'escrowed' },
        { status: 'released', providerPending: true },
        after(session),
      ),
    )
    await audit(session, 'item_returned', user, { item: item._id, claim: claim._id })
    await notify(session, [claim.claimant], 'item_returned', item._id, claim._id)
    if (payment.finder && payment.finderShare > 0) {
      await notify(session, [payment.finder], 'reward_released', item._id, claim._id)
    }
    await rejectHeldClaims(session, item)
    return { claimId: claim.id }
  })

  if ('claimId' in result) return result
  if (result.triesLeft <= 0) throw new AppError(409, 'CODE_LOCKED')
  throw new AppError(409, 'WRONG_CODE', { triesLeft: String(result.triesLeft) })
}

// Disputes

/** The owner reports a problem before collecting. Pickup is blocked until an admin decides. */
export function openDispute(user: UserDoc, claimId: string, reason: string) {
  return transaction(async (session) => {
    const claim = await Claim.findOne({ _id: claimId, claimant: user._id }).session(session)
    if (!claim) throw new AppError(404, 'NOT_FOUND')
    if (claim.status !== 'paid') throw new AppError(409, 'INVALID_STATE')
    expectMoved(
      await Transaction.findOneAndUpdate(
        { claim: claim._id, status: 'escrowed' },
        { status: 'disputed' },
        after(session),
      ),
      'DISPUTE_OPEN',
    )
    // Writing the claim means a hand-over at the same moment cannot also go through.
    expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'paid' },
        { dispute: { reason, openedAt: new Date() } },
        after(session),
      ),
    )
    const item = await Item.findById(claim.item).session(session).orFail()
    const admins = await User.find({ role: 'admin', banned: false }).session(session)
    await audit(session, 'dispute_opened', user, { item: item._id, claim: claim._id })
    await notify(
      session,
      [...(await deskStaff(session, item.desk!)), ...admins.map((admin) => admin._id)],
      'dispute_opened',
      item._id,
      claim._id,
    )
  })
}

/** An admin refunds in full, or dismisses the dispute so that pickup can go on. */
export function resolveDispute(user: UserDoc, claimId: string, resolution: 'refund' | 'dismiss', note: string) {
  return transaction(async (session) => {
    const { claim, item } = await claimAtDesk(session, user, claimId)
    // Sending the same refund again changes nothing.
    if (resolution === 'refund' && claim.dispute?.resolution === 'refunded') return
    const payment = await Transaction.findOne({ claim: claim._id }).session(session)
    if (claim.status !== 'paid' || payment?.status !== 'disputed') throw new AppError(409, 'INVALID_STATE')

    expectMoved(
      await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'paid' },
        {
          'dispute.resolvedAt': new Date(),
          'dispute.resolution': resolution === 'refund' ? 'refunded' : 'dismissed',
          'dispute.note': note,
        },
        after(session),
      ),
    )
    if (resolution === 'refund') {
      await refundPaidClaim(session, user, claim, note, 'disputed')
    } else {
      expectMoved(
        await Transaction.findOneAndUpdate(
          { claim: claim._id, status: 'disputed' },
          { status: 'escrowed' },
          after(session),
        ),
      )
    }
    await audit(session, `dispute_${resolution === 'refund' ? 'refunded' : 'dismissed'}`, user, {
      item: item._id,
      claim: claim._id,
      reason: note,
    })
    await notify(session, [claim.claimant], 'dispute_resolved', item._id, claim._id)
  })
}

// Moving and disposal

/** Another desk takes over an item. `campus` stays where it was found. */
export function moveItem(user: UserDoc, ref: string, deskId: string) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref, 'found')
    await assertMayDecide(user, item, session)
    const desk = await Desk.findById(deskId).session(session)
    if (!desk) throw new AppError(400, 'VALIDATION', { desk: 'unknown' })
    if (desk._id.equals(item.desk)) throw new AppError(400, 'VALIDATION', { desk: 'same' })
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'at_desk' },
        { desk: desk._id },
        after(session),
      ),
    )
    await audit(session, 'item_moved', user, { item: item._id, desk: desk._id, fromDesk: item.desk! })
    await notify(session, await deskStaff(session, desk._id), 'item_moved', item._id)
  })
}

export function disposeItem(user: UserDoc, ref: string, reason: string) {
  return transaction(async (session) => {
    const item = await itemByRef(session, ref, 'found')
    await assertMayDecide(user, item, session)
    if (item.status !== 'at_desk') throw new AppError(409, 'INVALID_STATE')
    if (!isDisposable(item)) throw new AppError(409, 'TOO_EARLY')
    // A new claim writes the item too, so it cannot slip in between this check and the update.
    if (await Claim.exists({ item: item._id, status: { $in: openClaimStatuses } }).session(session)) {
      throw new AppError(409, 'CLAIMS_OPEN')
    }
    expectMoved(
      await Item.findOneAndUpdate(
        { _id: item._id, status: 'at_desk' },
        { status: 'disposed' },
        after(session),
      ),
    )
    await audit(session, 'item_disposed', user, { item: item._id, reason })
    await notify(session, item.reporter ? [item.reporter] : [], 'item_disposed', item._id)
  })
}

// Expiry. The job may run twice at once, or find a record that has just changed: the filters
// make the second change a no-op.

export function expireReport(itemId: Types.ObjectId, now: Date) {
  return transaction(async (session) => {
    const item = await Item.findOneAndUpdate(
      { _id: itemId, type: 'found', status: 'reported', expiresAt: { $lte: now } },
      { status: 'expired', expiresAt: null },
      after(session),
    )
    if (!item) return
    await audit(session, 'report_expired', null, { item: item._id })
    await notify(session, item.reporter ? [item.reporter] : [], 'report_expired', item._id)
  })
}

/** An approval nobody paid for: the item is listed again and the held claims can be decided. */
export function expireApproval(claimId: Types.ObjectId, now: Date) {
  return transaction(async (session) => {
    const claim = await Claim.findOneAndUpdate(
      { _id: claimId, status: 'approved', expiresAt: { $lte: now } },
      { status: 'expired', expiresAt: null },
      after(session),
    )
    if (!claim) return
    const item = expectMoved(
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
    await releaseLostReport(session, claim)
    await audit(session, 'claim_expired', null, { item: item._id, claim: claim._id })
    const told = [claim.claimant, ...(await deskStaff(session, item.desk!))]
    await notify(session, told, 'claim_expired', item._id, claim._id)
  })
}
