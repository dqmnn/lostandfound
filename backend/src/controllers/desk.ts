import type { z } from 'zod'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import { Claim } from '../models/Claim.ts'
import { Item } from '../models/Item.ts'
import { User } from '../models/User.ts'
import type { checkInBody, pageQuery, queueQuery, walkInBody } from '../routes/schemas.ts'
import { deskClaim } from '../serializers.ts'
import { assertMayDecide, audienceOf } from '../services/access.ts'
import * as lifecycle from '../services/lifecycle.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'
import { show } from './items.ts'

/** Items waiting to be handed in, or with claims to decide, at the person's desk. */
export async function getQueue(input: Input<undefined, z.infer<typeof queueQuery>>) {
  const user = signedIn(input)
  const { view, desk, cursor } = input.query
  if (user.role === 'staff' && !user.desk) throw new AppError(403, 'FORBIDDEN')
  const atDesk = user.role === 'staff' ? user.desk : desk

  const wanted: Record<string, unknown> =
    view === 'incoming'
      ? { status: 'reported', expiresAt: { $gt: new Date() } }
      : {
          status: { $in: ['at_desk', 'reserved'] },
          _id: { $in: await Claim.distinct('item', { status: 'pending' }) },
        }
  const rows = await Item.find({
    $and: [{ type: 'found' }, wanted, atDesk ? { desk: atDesk } : {}, afterCursor('date', cursor)],
  })
    .sort(newestFirst('date'))
    .limit(pageLimit)

  // Each row is shown as this person may see it: less for items they found or are claiming.
  const shown = new Map(
    await Promise.all(
      rows.map(async (item) => [item.ref, await show(item, (await audienceOf(user, item))!)] as const),
    ),
  )
  return toPage(rows, (item) => item.date, (item) => shown.get(item.ref)!)
}

export async function logWalkIn(input: Input<z.infer<typeof walkInBody>, undefined>) {
  const user = signedIn(input)
  const { privateMarks, ...report } = input.body
  const item = await lifecycle.logWalkIn(user, report, privateMarks)
  return show(item, (await audienceOf(user, item))!)
}

export async function checkIn(input: Input<z.infer<typeof checkInBody>, undefined>) {
  const user = signedIn(input)
  const item = await lifecycle.checkIn(user, input.params.ref!, input.body.privateMarks)
  return show(item, (await audienceOf(user, item))!)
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
      ),
  )
}
