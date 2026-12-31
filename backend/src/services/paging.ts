// Newest first. The id breaks ties, so rows with the same time are never skipped or repeated.
import { Types } from 'mongoose'
import { lists } from '../config/rules.ts'
import { AppError } from '../errors.ts'

type Field = 'date' | 'createdAt'

export const newestFirst = (field: Field) => ({ [field]: -1 as const, _id: -1 as const })

/**
 * Makes a search match its own characters only. Just what PCRE2 treats as special is escaped:
 * MongoDB refuses the `\uXXXX` that `RegExp.escape` writes for some characters.
 */
export const literal = (value: string) => value.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')

export function afterCursor(field: Field, cursor: string | undefined): Record<string, unknown> {
  if (!cursor) return {}
  const [time, id] = Buffer.from(cursor, 'base64url').toString().split('.')
  const at = new Date(Number(time))
  if (!time || Number.isNaN(at.getTime()) || !id || !/^[a-f\d]{24}$/.test(id)) {
    throw new AppError(400, 'VALIDATION', { cursor: 'invalid_format' })
  }
  return { $or: [{ [field]: { $lt: at } }, { [field]: at, _id: { $lt: new Types.ObjectId(id) } }] }
}

/** Takes one row more than a page, to know whether another page follows. */
export const pageLimit = lists.pageSize + 1

export function toPage<Row extends { _id: Types.ObjectId }, Out>(
  rows: Row[],
  time: (row: Row) => Date,
  serialize: (row: Row) => Out,
) {
  const shown = rows.slice(0, lists.pageSize)
  const last = shown.at(-1)
  const nextCursor =
    rows.length > shown.length && last
      ? Buffer.from(`${time(last).getTime()}.${last._id.toString()}`).toString('base64url')
      : null
  return { items: shown.map(serialize), nextCursor }
}
