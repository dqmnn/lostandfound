// Checks what a report says against the campus lists and the money rules, and edits reports.
import { Types } from 'mongoose'
import { categories, time, type Category, type LocationKey } from '../config/rules.ts'
import { transaction } from '../db.ts'
import { AppError } from '../errors.ts'
import { Campus } from '../models/Campus.ts'
import { Desk } from '../models/Desk.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import type { UserDoc } from '../models/User.ts'
import { assertOwner } from './access.ts'
import { attachPhoto, detachPhoto } from './photos.ts'

export interface FoundReport {
  title: string
  category: Category
  location: LocationKey
  desk: string
  date: string
  description?: string | undefined
  exactSpot?: string | undefined
  photoId?: string | undefined
}

export interface LostReport {
  title: string
  category: Category
  campus: string
  location: LocationKey
  date: string
  reward: number
  description?: string | undefined
  photoId?: string | undefined
  details: { contents?: string | undefined; marks: string; lastSpot?: string | undefined }
}

const invalid = (field: string, problem: string) => new AppError(400, 'VALIDATION', { [field]: problem })

/** The date on campus, as YYYY-MM-DD. */
export const campusDay = (at = new Date()) =>
  new Date(at.getTime() + time.utcOffsetHours * 3_600_000).toISOString().slice(0, 10)

function toDate(date: string): Date {
  if (date > campusDay()) throw invalid('date', 'in_future')
  return new Date(`${date}T00:00:00Z`)
}

async function checkLocation(campusKey: string, location: LocationKey) {
  const campus = await Campus.findOne({ key: campusKey })
  if (!campus) throw invalid('campus', 'unknown')
  if (!campus.locations.includes(location)) throw invalid('location', 'not_on_campus')
}

/** Absent unless one was sent, so that an edit without a photo leaves the old one. */
const photoOf = (id: string | undefined) => (id ? { photo: new Types.ObjectId(id) } : {})

export async function foundFields(report: FoundReport) {
  const desk = Types.ObjectId.isValid(report.desk) ? await Desk.findById(report.desk) : null
  if (!desk) throw invalid('desk', 'unknown')
  await checkLocation(desk.campus, report.location)
  return {
    title: report.title,
    category: report.category,
    campus: desk.campus,
    location: report.location,
    desk: desk._id,
    date: toDate(report.date),
    description: report.description ?? '',
    exactSpot: report.exactSpot ?? '',
    ...photoOf(report.photoId),
  }
}

export async function lostFields(report: LostReport) {
  await checkLocation(report.campus, report.location)
  if (report.reward < categories[report.category].minReward) {
    throw new AppError(400, 'REWARD_TOO_LOW', { reward: 'too_small' })
  }
  return {
    title: report.title,
    category: report.category,
    campus: report.campus,
    location: report.location,
    date: toDate(report.date),
    reward: report.reward,
    description: report.description ?? '',
    details: {
      contents: report.details.contents ?? '',
      marks: report.details.marks,
      lastSpot: report.details.lastSpot ?? '',
    },
    ...photoOf(report.photoId),
  }
}

/** A found report can change until it is handed in; a lost report while nobody is claiming with it. */
const editableStatus = { found: 'reported', lost: 'searching' } as const

function save(user: UserDoc, item: ItemDoc, fields: { photo?: Types.ObjectId } & Record<string, unknown>) {
  return transaction(async (session) => {
    const saved = await Item.findOneAndUpdate(
      { _id: item._id, status: editableStatus[item.type] },
      { $set: fields },
      { returnDocument: 'after', session },
    )
    if (!saved) throw new AppError(409, 'INVALID_STATE')
    if (fields.photo && !item.photo?.equals(fields.photo)) {
      await attachPhoto(session, user, fields.photo, item._id)
      await detachPhoto(session, item.photo)
    }
    return saved
  })
}

/** Everything a lost report says, apart from the reward, in a form that can be compared. */
const wording = (report: Omit<Awaited<ReturnType<typeof lostFields>>, 'reward'>) =>
  JSON.stringify([
    report.title,
    report.category,
    report.campus,
    report.location,
    report.date,
    report.description,
    report.details.contents,
    report.details.marks,
    report.details.lastSpot,
    report.photo?.toString() ?? '',
  ])

/** `parse` validates the changes for the type of item being edited. */
export async function editReport(
  user: UserDoc,
  ref: string,
  parse: { found: () => Partial<FoundReport>; lost: () => Partial<LostReport> },
) {
  const item = await Item.findOne({ ref })
  if (!item) throw new AppError(404, 'NOT_FOUND')
  await assertOwner(user, item)

  const current = {
    title: item.title,
    category: item.category,
    location: item.location,
    date: item.date.toISOString().slice(0, 10),
    description: item.description,
  }
  if (item.type === 'found') {
    const report = { ...current, desk: item.desk!.toString(), exactSpot: item.exactSpot }
    return save(user, item, await foundFields({ ...report, ...parse.found() }))
  }
  const report = {
    ...current,
    campus: item.campus,
    reward: item.reward!,
    details: { ...item.details!, marks: item.details!.marks },
  }
  const fields = await lostFields({ ...report, ...parse.lost() })
  const before = wording({
    ...current,
    ...report,
    date: item.date,
    details: report.details,
    ...(item.photo && { photo: item.photo }),
  })
  const after = { photo: item.photo ?? undefined, ...fields }
  return save(user, item, wording(after) === before ? fields : { ...fields, editedAt: new Date() })
}
