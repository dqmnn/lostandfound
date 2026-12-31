import type { z } from 'zod'
import { AppError } from '../errors.ts'
import { signedIn, type Input } from '../middleware/handle.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { itemTypes, type ItemType } from '../models/statuses.ts'
import { User, type UserDoc } from '../models/User.ts'
import { foundBody, lostBody, type feedQuery } from '../routes/schemas.ts'
import { serializeItem } from '../serializers.ts'
import { audienceOf, listedStatus, type Audience } from '../services/access.ts'
import * as lifecycle from '../services/lifecycle.ts'
import { afterCursor, newestFirst, pageLimit, toPage } from '../services/paging.ts'
import { editReport } from '../services/reports.ts'

/**
 * Makes a search match its own characters only. Just what PCRE2 treats as special is escaped:
 * MongoDB refuses the `\uXXXX` that `RegExp.escape` writes for some characters.
 */
const literal = (value: string) => value.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')

/** The item as this person may see it. Staff and admins also learn who reported it. */
export async function show(item: ItemDoc, audience: Audience) {
  const staff = audience === 'staff' || audience === 'admin'
  const reporter = staff && item.reporter ? await User.findById(item.reporter) : null
  return serializeItem(item, audience, reporter)
}

async function showTo(user: UserDoc | undefined, item: ItemDoc) {
  const audience = await audienceOf(user, item)
  if (!audience) throw new AppError(404, 'NOT_FOUND')
  return show(item, audience)
}

export async function listItems({ query }: Input<undefined, z.infer<typeof feedQuery>>) {
  const { type, campus, category, location, from, to, q, cursor } = query
  const listed = (types: readonly ItemType[]) => ({
    $or: types.map((each) => ({ type: each, status: listedStatus[each] })),
  })
  const conditions: Record<string, unknown>[] = []
  if (campus) conditions.push({ campus })
  if (category) conditions.push({ category })
  if (location) conditions.push({ location })
  if (from) conditions.push({ date: { $gte: new Date(from) } })
  if (to) conditions.push({ date: { $lte: new Date(to) } })
  if (q) {
    // Only public text is searched, so a search cannot confirm what is hidden.
    const match = { $regex: literal(q), $options: 'i' }
    const notIdCard = { $ne: 'id_card' }
    conditions.push({
      $or: [
        { ref: match },
        { category: notIdCard, title: match },
        { type: 'lost', category: notIdCard, description: match },
      ],
    })
  }
  const count = (each: ItemType) => Item.countDocuments({ $and: [listed([each]), ...conditions] })
  const [rows, counts] = await Promise.all([
    Item.find({ $and: [listed(type ? [type] : itemTypes), afterCursor('date', cursor), ...conditions] })
      .sort(newestFirst('date'))
      .limit(pageLimit),
    // How many of each type match, whichever is shown. Only the first page needs it.
    cursor ? null : Promise.all(itemTypes.map(count)),
  ])
  return {
    ...toPage(rows, (item) => item.date, (item) => serializeItem(item, 'public')),
    ...(counts && { counts: { found: counts[0]!, lost: counts[1]! } }),
  }
}

export async function getItem({ user, params }: Input<undefined, undefined>) {
  const item = await Item.findOne({ ref: params.ref })
  if (!item) throw new AppError(404, 'NOT_FOUND')
  return showTo(user, item)
}

export async function createFound(input: Input<z.infer<typeof foundBody>, undefined>) {
  return serializeItem(await lifecycle.reportFound(signedIn(input), input.body), 'owner')
}

export async function createLost(input: Input<z.infer<typeof lostBody>, undefined>) {
  return serializeItem(await lifecycle.reportLost(signedIn(input), input.body), 'owner')
}

export async function patchItem(input: Input<unknown, undefined>) {
  const item = await editReport(signedIn(input), input.params.ref!, {
    found: () => foundBody.partial().parse(input.body),
    lost: () => lostBody.partial().parse(input.body),
  })
  return serializeItem(item, 'owner')
}

export async function withdrawItem(input: Input<undefined, undefined>) {
  return serializeItem(await lifecycle.withdrawReport(signedIn(input), input.params.ref!), 'owner')
}

export async function closeItem(input: Input<undefined, undefined>) {
  return serializeItem(await lifecycle.closeReport(signedIn(input), input.params.ref!), 'owner')
}
