// What admins change about accounts and desks. Neither is a status, so it is not in the lifecycle.
import { transaction } from '../db.ts'
import { AppError } from '../errors.ts'
import { Campus } from '../models/Campus.ts'
import { Desk } from '../models/Desk.ts'
import { User, type UserDoc } from '../models/User.ts'
import type { Role } from '../models/statuses.ts'
import { audit } from './records.ts'

export interface UserChange {
  role?: Role | undefined
  desk?: string | undefined
  banned?: boolean | undefined
}

export interface DeskFields {
  name: string
  place: string
  hours: { days: number[]; open: string; close: string }
}

export function updateUser(admin: UserDoc, id: string, change: UserChange) {
  return transaction(async (session) => {
    const user = await User.findById(id).session(session)
    if (!user) throw new AppError(404, 'NOT_FOUND')
    // The public demo's shared accounts stay as they are.
    if (user.demo) throw new AppError(403, 'DEMO_ACCOUNT')
    // An admin cannot change their own role, or lock themselves out.
    if (user._id.equals(admin._id) && (change.role !== undefined || change.banned !== undefined)) {
      throw new AppError(403, 'OWN_ACCOUNT')
    }

    const role = change.role ?? user.role
    // Only staff have a desk, so it goes with the role.
    let desk = role === 'staff' ? user.desk : null
    if (change.desk !== undefined) {
      if (role !== 'staff') throw new AppError(400, 'VALIDATION', { desk: 'staff_only' })
      const found = await Desk.findById(change.desk).session(session)
      if (!found) throw new AppError(400, 'VALIDATION', { desk: 'unknown' })
      desk = found._id
    }
    if (role === 'staff' && !desk) throw new AppError(400, 'VALIDATION', { desk: 'required' })

    const banned = change.banned ?? user.banned
    user.set({ role, desk, banned })
    await user.save({ session })
    await audit(session, 'user_updated', admin, {
      user: user._id,
      ...(desk && { desk }),
      reason: `role: ${role}, banned: ${String(banned)}`,
    })
    return user
  })
}

export async function createDesk(admin: UserDoc, fields: DeskFields & { campus: string }) {
  if (!(await Campus.exists({ key: fields.campus }))) {
    throw new AppError(400, 'VALIDATION', { campus: 'unknown' })
  }
  return transaction(async (session) => {
    const [desk] = await Desk.create([fields], { session })
    await audit(session, 'desk_created', admin, { desk: desk!._id })
    return desk!
  })
}

/** A desk keeps its campus: its items were found there. */
export function updateDesk(admin: UserDoc, id: string, change: Partial<DeskFields>) {
  return transaction(async (session) => {
    const desk = await Desk.findByIdAndUpdate(id, change, { session, returnDocument: 'after' })
    if (!desk) throw new AppError(404, 'NOT_FOUND')
    await audit(session, 'desk_updated', admin, { desk: desk._id })
    return desk
  })
}
