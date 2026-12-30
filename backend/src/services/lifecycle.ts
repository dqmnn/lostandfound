// The only place where a status changes. Every change happens inside a transaction, names the
// status it expects in the update filter, and writes its audit entry and notifications.
// MongoDB may run a transaction again after a conflict: callbacks touch nothing but the database.
import mongoose, { type ClientSession, type Types } from 'mongoose'
import { time } from '../config/rules.ts'
import { AppError } from '../errors.ts'
import { AuditLog } from '../models/AuditLog.ts'
import { nextReference } from '../models/Counter.ts'
import { Item } from '../models/Item.ts'
import { Notification, type NotificationType } from '../models/Notification.ts'
import { User, type UserDoc } from '../models/User.ts'
import type { ItemType } from '../models/statuses.ts'
import { assertMayDecide, assertOwner } from './access.ts'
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
