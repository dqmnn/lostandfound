import { Types } from 'mongoose'
import type { z } from 'zod'
import { time } from '../config/rules.ts'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import { AuditLog } from '../models/AuditLog.ts'
import { Claim } from '../models/Claim.ts'
import { Desk } from '../models/Desk.ts'
import { Item } from '../models/Item.ts'
import { openClaimStatuses } from '../models/statuses.ts'
import { Transaction } from '../models/Transaction.ts'
import { User } from '../models/User.ts'
import type { deskBody, deskChangeBody, pageQuery, userChangeBody, usersQuery } from '../routes/schemas.ts'
import { adminDesk, adminUser, auditEntry, disputeRow, ledgerRow } from '../serializers.ts'
import * as admin from '../services/admin.ts'
import { daysBefore } from '../services/flags.ts'
import { afterCursor, literal, newestFirst, pageLimit, toPage } from '../services/paging.ts'

type Paged = Input<undefined, z.infer<typeof pageQuery>>

function idOf({ params }: { params: Record<string, string> }) {
  if (!Types.ObjectId.isValid(params.id!)) throw new AppError(404, 'NOT_FOUND')
  return params.id!
}

/** A few numbers for the admin's front page. */
export async function getStats() {
  const now = new Date()
  const count = <Row>(rows: Row[], key: (row: Row) => string, value: (row: Row) => number) =>
    Object.fromEntries(rows.map((row) => [key(row), value(row)]))

  const [items, claims, money, disputes, uncollected, unclaimed, users] = await Promise.all([
    Item.aggregate<{ _id: { type: string; status: string }; count: number }>([
      { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } },
    ]),
    Claim.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Transaction.aggregate<{ _id: string; amount: number; finderShare: number; deskShare: number }>([
      {
        $group: {
          _id: '$status',
          amount: { $sum: '$amount' },
          finderShare: { $sum: '$finderShare' },
          deskShare: { $sum: '$deskShare' },
        },
      },
    ]),
    Transaction.countDocuments({ status: 'disputed' }),
    Claim.countDocuments({
      status: 'paid',
      paidAt: { $lte: daysBefore(now, time.collectionFlagDays) },
    }),
    Item.countDocuments({
      type: 'found',
      status: 'at_desk',
      listedAt: { $lte: daysBefore(now, time.disposalAfterDays) },
      _id: { $nin: await Claim.distinct('item', { status: { $in: openClaimStatuses } }) },
    }),
    User.countDocuments(),
  ])

  const itemsOf = (type: string) =>
    count(
      items.filter((row) => row._id.type === type),
      (row) => row._id.status,
      (row) => row.count,
    )
  return {
    found: itemsOf('found'),
    lost: itemsOf('lost'),
    claims: count(claims, (row) => row._id, (row) => row.count),
    money: Object.fromEntries(
      money.map(({ _id, amount, finderShare, deskShare }) => [_id, { amount, finderShare, deskShare }]),
    ),
    disputes,
    uncollected,
    disposable: unclaimed,
    users,
  }
}

export async function getLedger({ query }: Paged) {
  const rows = await Transaction.find(afterCursor('createdAt', query.cursor))
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const [items, people] = await Promise.all([
    Item.find({ _id: { $in: rows.map((row) => row.item) } }, 'ref'),
    User.find({ _id: { $in: rows.flatMap((row) => [row.payer, row.finder]) } }),
  ])
  const personOf = (id: Types.ObjectId | null | undefined) => people.find((each) => each._id.equals(id)) ?? null
  return toPage(
    rows,
    (row) => row.createdAt,
    (row) =>
      ledgerRow(row, items.find((item) => item._id.equals(row.item))!.ref, personOf(row.payer), personOf(row.finder)),
  )
}

export async function listDisputes({ query }: Paged) {
  const open = await Transaction.distinct('claim', { status: 'disputed' })
  const rows = await Claim.find({ $and: [{ _id: { $in: open } }, afterCursor('createdAt', query.cursor)] })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const [items, claimants, payments] = await Promise.all([
    Item.find({ _id: { $in: rows.map((claim) => claim.item) } }),
    User.find({ _id: { $in: rows.map((claim) => claim.claimant) } }),
    Transaction.find({ claim: { $in: rows.map((claim) => claim._id) } }),
  ])
  return toPage(
    rows,
    (claim) => claim.createdAt,
    (claim) =>
      disputeRow(
        claim,
        items.find((item) => item._id.equals(claim.item))!,
        claimants.find((each) => each._id.equals(claim.claimant)) ?? null,
        payments.find((payment) => payment.claim.equals(claim._id))!.amount,
      ),
  )
}

/** Everyone, or those whose name or email holds the words searched for. */
export async function listUsers({ query }: Input<undefined, z.infer<typeof usersQuery>>) {
  const match = query.q && { $regex: literal(query.q), $options: 'i' }
  // A hidden email is not searched, so a search cannot confirm what it is.
  const wanted = match ? { $or: [{ name: match }, { email: match, contactHidden: { $ne: true } }] } : {}
  const rows = await User.find({ $and: [wanted, afterCursor('createdAt', query.cursor)] })
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  return toPage(rows, (user) => user.createdAt, adminUser)
}

export async function patchUser(input: Input<z.infer<typeof userChangeBody>, undefined>) {
  return adminUser(await admin.updateUser(signedIn(input), idOf(input), input.body))
}

export async function listDesks({ query }: Paged) {
  const rows = await Desk.find(afterCursor('createdAt', query.cursor))
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  return toPage(rows, (desk) => desk.createdAt, adminDesk)
}

export async function postDesk(input: Input<z.infer<typeof deskBody>, undefined>) {
  return adminDesk(await admin.createDesk(signedIn(input), input.body))
}

export async function patchDesk(input: Input<z.infer<typeof deskChangeBody>, undefined>) {
  return adminDesk(await admin.updateDesk(signedIn(input), idOf(input), input.body))
}

export async function listAudit({ query }: Paged) {
  const rows = await AuditLog.find(afterCursor('createdAt', query.cursor))
    .sort(newestFirst('createdAt'))
    .limit(pageLimit)
  const [actors, items] = await Promise.all([
    User.find({ _id: { $in: rows.map((row) => row.actor) } }),
    Item.find({ _id: { $in: rows.map((row) => row.item) } }, 'ref'),
  ])
  return toPage(
    rows,
    (row) => row.createdAt,
    (row) =>
      auditEntry(
        row,
        actors.find((actor) => actor._id.equals(row.actor)) ?? null,
        items.find((item) => item._id.equals(row.item))?.ref ?? null,
      ),
  )
}
