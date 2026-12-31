// The audit entry and the notifications written along with a change, in its transaction.
import type { ClientSession, Types } from 'mongoose'
import { AuditLog } from '../models/AuditLog.ts'
import { Notification, type NotificationType } from '../models/Notification.ts'
import { User, type UserDoc } from '../models/User.ts'

type Id = Types.ObjectId

/** `actor` is null when the system acts by itself. */
export async function audit(
  session: ClientSession,
  action: string,
  actor: UserDoc | null,
  about: { item?: Id; claim?: Id | null; user?: Id; desk?: Id; fromDesk?: Id; reason?: string },
) {
  await AuditLog.create([{ action, actor: actor?._id ?? null, ...about }], { session })
}

export async function notify(
  session: ClientSession,
  users: Id[],
  type: NotificationType,
  item: Id,
  claim: Id | null = null,
) {
  if (!users.length) return
  await Notification.create(
    users.map((user) => ({ user, type, item, claim })),
    { session, ordered: true },
  )
}

export async function deskStaff(session: ClientSession, desk: Id) {
  const staff = await User.find({ role: 'staff', desk, banned: false }).session(session)
  return staff.map((user) => user._id)
}
