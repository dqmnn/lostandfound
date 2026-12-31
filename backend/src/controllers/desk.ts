import type { z } from 'zod'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import { time } from '../config/rules.ts'
import { Claim } from '../models/Claim.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { openClaimStatuses, type ClaimStatus } from '../models/statuses.ts'
import { Transaction } from '../models/Transaction.ts'
import { User } from '../models/User.ts'
import type { checkInBody, moveBody, pageQuery, queueQuery, reasonBody, walkInBody } from '../routes/schemas.ts'
import { deskClaim, pendingRow, pickupRow } from '../serializers.ts'
import { assertMayDecide, audienceOf } from '../services/access.ts'
import { daysBefore } from '../services/flags.ts'
import * as lifecycle from '../services/lifecycle.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'
import { show } from './items.ts'

/** Which of the desk's items each view of the queue holds. */
async function wantedIn(view: z.infer<typeof queueQuery>['view']): Promise<Record<string, unknown>> {
  const now = new Date()
  const claimed = (statuses: ClaimStatus[]) => Claim.distinct('item', { status: { $in: statuses } })
  switch (view) {
    case 'incoming':
      return { status: 'reported', expiresAt: { $gt: now } }
    case 'claims':
      return { status: { $in: ['at_desk', 'reserved'] }, _id: { $in: await claimed(['pending']) } }
    case 'pickup':
      return { status: 'ready_for_pickup' }
    case 'shelf':
      return { status: 'at_desk' }
    case 'disposal':
      return {
        status: 'at_desk',
        listedAt: { $lte: daysBefore(now, time.disposalAfterDays) },
        _id: { $nin: await claimed(openClaimStatuses) },
      }
  }
}

/** The paid claim of each item that is waiting to be collected. */
async function waitingClaims(items: ItemDoc[]) {
  const claims = await Claim.find({ item: { $in: items.map((item) => item._id) }, status: 'paid' })
  const [claimants, payments] = await Promise.all([
    User.find({ _id: { $in: claims.map((claim) => claim.claimant) } }),
    Transaction.find({ claim: { $in: claims.map((claim) => claim._id) } }),
  ])
  return (item: ItemDoc, audience: 'staff' | 'admin') => {
    const claim = claims.find((each) => each.item.equals(item._id))
    if (!claim) return null
    const payment = payments.find((each) => each.claim.equals(claim._id))!
    const claimant = claimants.find((each) => each._id.equals(claim.claimant)) ?? null
    return pickupRow(claim, payment, claimant, audience)
  }
}

/** Items waiting on the person's desk: to hand in, to decide, to hand over, on the shelf or to dispose of. */
export async function getQueue(input: Input<undefined, z.infer<typeof queueQuery>>) {
  const user = signedIn(input)
  const { view, desk, cursor } = input.query
  if (user.role === 'staff' && !user.desk) throw new AppError(403, 'FORBIDDEN')
  const atDesk = user.role === 'staff' ? user.desk : desk

  const rows = await Item.find({
    $and: [
      { type: 'found' },
      await wantedIn(view),
      atDesk ? { desk: atDesk } : {},
      afterCursor('date', cursor),
    ],
  })
    .sort(newestFirst('date'))
    .limit(pageLimit)
  const [waiting, pending] = await Promise.all([
    waitingClaims(rows),
    Claim.find({ item: { $in: rows.map((item) => item._id) }, status: 'pending' }),
  ])

  // Each row is shown as this person may see it: less for items they found or are claiming.
  const shown = new Map(
    await Promise.all(
      rows.map(async (item) => {
        const audience = (await audienceOf(user, item))!
        const desk = audience === 'staff' || audience === 'admin'
        const pickup = desk ? waiting(item, audience) : null
        const claims = desk ? pendingRow(pending.filter((claim) => claim.item.equals(item._id))) : null
        return [item.ref, { ...(await show(item, audience)), pickup, claims }] as const
      }),
    ),
  )
  return toPage(rows, (item) => item.date, (item) => shown.get(item.ref)!)
}

export async function logWalkIn(input: Input<z.infer<typeof walkInBody>, undefined>) {
  const user = signedIn(input)
  const item = await lifecycle.logWalkIn(user, input.body)
  return show(item, (await audienceOf(user, item))!)
}

export async function checkIn(input: Input<z.infer<typeof checkInBody>, undefined>) {
  const user = signedIn(input)
  const item = await lifecycle.checkIn(user, input.params.ref!, input.body)
  return show(item, (await audienceOf(user, item))!)
}

export async function moveItem(input: Input<z.infer<typeof moveBody>, undefined>) {
  const { ref } = input.params
  await lifecycle.moveItem(signedIn(input), ref!, input.body.desk)
  return { ref, desk: input.body.desk }
}

export async function disposeItem(input: Input<z.infer<typeof reasonBody>, undefined>) {
  const { ref } = input.params
  await lifecycle.disposeItem(signedIn(input), ref!, input.body.reason)
  return { ref, status: 'disposed' }
}

export async function getItemClaims(input: Input<undefined, z.infer<typeof pageQuery>>) {
  const user = signedIn(input)
  const item = await Item.findOne({ ref: input.params.ref, type: 'found' })
  if (!item) throw new AppError(404, 'NOT_FOUND')
  await assertMayDecide(user, item)

  const rows = await Claim.find({ $and: [{ item: item._id }, afterCursor('createdAt', input.query.cursor)] })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const lostReports = await Item.find({ _id: { $in: rows.map((claim) => claim.lostItem) } })
  const claimants = await User.find({ _id: { $in: rows.map((claim) => claim.claimant) } })
  const payments = await Transaction.find({ claim: { $in: rows.map((claim) => claim._id) } })
  const audience = user.role === 'admin' ? 'admin' : 'staff'

  return toPage(
    rows,
    (claim) => claim.createdAt,
    (claim) =>
      deskClaim(
        claim,
        item,
        lostReports.find((lost) => lost._id.equals(claim.lostItem))!,
        claimants.find((claimant) => claimant._id.equals(claim.claimant)) ?? null,
        audience,
        payments.find((payment) => payment.claim.equals(claim._id)) ?? null,
      ),
  )
}
