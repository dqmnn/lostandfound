import type { z } from 'zod'
import { signedIn, type Input } from '../middleware/handle.ts'
import { Claim } from '../models/Claim.ts'
import { Item } from '../models/Item.ts'
import { Notification } from '../models/Notification.ts'
import { Transaction } from '../models/Transaction.ts'
import type { UserDoc } from '../models/User.ts'
import type { pageQuery, readBody } from '../routes/schemas.ts'
import { notification, ownClaim, serializeItem } from '../serializers.ts'
import { matchesFor } from '../services/matching.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'

type Paged = Input<undefined, z.infer<typeof pageQuery>>

export async function myItems(input: Paged) {
  const user = signedIn(input)
  const rows = await Item.find({
    $and: [{ reporter: user._id }, afterCursor('date', input.query.cursor)],
  })
    .sort(newestFirst('date'))
    .limit(pageLimit)
  // What a finder stands to get, or has got: refunded and cancelled payments are left out.
  const payments = await Transaction.find({
    finder: user._id,
    item: { $in: rows.map((item) => item._id) },
    status: { $nin: ['refunded', 'cancelled'] },
  })
  return toPage(
    rows,
    (item) => item.date,
    (item) => {
      const payment = payments.find((each) => each.item.equals(item._id))
      return {
        ...serializeItem(item, 'owner'),
        earning: payment ? { status: payment.status, amount: payment.finderShare } : null,
      }
    },
  )
}

export async function myClaims(input: Paged) {
  const rows = await Claim.find({
    $and: [{ claimant: signedIn(input)._id }, afterCursor('createdAt', input.query.cursor)],
  })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const items = await Item.find({ _id: { $in: rows.flatMap((claim) => [claim.item, claim.lostItem]) } })
  const payments = await Transaction.find({ claim: { $in: rows.map((claim) => claim._id) } })
  const byId = new Map(items.map((item) => [item.id, item]))

  return toPage(
    rows,
    (claim) => claim.createdAt,
    (claim) =>
      ownClaim(
        claim,
        byId.get(claim.item.toString())!,
        byId.get(claim.lostItem.toString())!,
        payments.find((payment) => payment.claim.equals(claim._id)),
      ),
  )
}

export async function myMatches(input: Paged) {
  const user = signedIn(input)
  const rows = await Item.find({
    $and: [{ reporter: user._id, type: 'lost', status: 'searching' }, afterCursor('date', input.query.cursor)],
  })
    .sort(newestFirst('date'))
    .limit(pageLimit)
  const found = new Map(
    await Promise.all(rows.map(async (lost) => [lost.ref, await matchesFor(user, lost)] as const)),
  )
  const page = toPage(rows, (lost) => lost.date, (lost) => ({
    lost: serializeItem(lost, 'owner'),
    matches: found.get(lost.ref)!.map((item) => serializeItem(item, 'public')),
  }))
  return { ...page, items: page.items.filter((row) => row.matches.length) }
}

const unreadCount = (user: UserDoc) => Notification.countDocuments({ user: user._id, read: false })

export async function myNotifications(input: Paged) {
  const user = signedIn(input)
  const rows = await Notification.find({
    $and: [{ user: user._id }, afterCursor('createdAt', input.query.cursor)],
  })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const items = await Item.find({ _id: { $in: rows.map((row) => row.item) } }, 'ref')
  const refs = new Map(items.map((item) => [item.id, item.ref]))
  return {
    ...toPage(rows, (row) => row.createdAt, (row) => notification(row, refs.get(row.item.toString())!)),
    unread: await unreadCount(user),
  }
}

/** Marks the named notifications as read, or all of them. */
export async function readNotifications(input: Input<z.infer<typeof readBody>, undefined>) {
  const user = signedIn(input)
  const { ids } = input.body
  await Notification.updateMany({ user: user._id, ...(ids && { _id: { $in: ids } }) }, { read: true })
  return { unread: await unreadCount(user) }
}
