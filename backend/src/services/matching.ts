// Scores lost reports against found items. It suggests; it never links anything by itself.
// Only what the public can see goes in, so a match cannot confirm anything private.
import type { ClientSession } from 'mongoose'
import { matching } from '../config/rules.ts'
import { Claim } from '../models/Claim.ts'
import { Item, type ItemDoc } from '../models/Item.ts'
import { blockingClaimStatuses } from '../models/statuses.ts'
import type { UserDoc } from '../models/User.ts'
import { listedStatus } from './access.ts'

const dayMs = 86_400_000

const words = (title: string) =>
  new Set(
    title
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= matching.wordMin && !matching.commonWords.includes(word)),
  )

/** The days in which something lost on one day could have been found. */
const foundBetween = (lost: Date) => ({
  from: new Date(lost.getTime() - matching.daysBefore * dayMs),
  to: new Date(lost.getTime() + matching.daysAfter * dayMs),
})

/** Null when they cannot be the same thing. */
export function score(lost: ItemDoc, found: ItemDoc): number | null {
  const { from, to } = foundBetween(lost.date)
  if (lost.category !== found.category || found.date < from || found.date > to) return null

  let points = 0
  if (lost.campus === found.campus) {
    points += matching.sameCampus
    if (lost.location === found.location) points += matching.sameLocation
  }
  const apart = Math.abs(found.date.getTime() - lost.date.getTime()) / dayMs
  if (apart <= matching.closeDays) points += matching.closeDate
  else if (apart <= matching.nearDays) points += matching.nearDate
  // An ID card's title is private.
  if (found.category !== 'id_card') {
    const theirs = words(found.title)
    const shared = [...words(lost.title)].filter((word) => theirs.has(word)).length
    points += Math.min(shared * matching.sharedWord, matching.maxWordPoints)
  }
  return points
}

const isMatch = (lost: ItemDoc, found: ItemDoc) => (score(lost, found) ?? 0) >= matching.threshold

/** The people whose lost report this newly listed item may answer. */
export async function ownersToTell(found: ItemDoc, session: ClientSession) {
  const reports = await Item.find({
    type: 'lost',
    status: 'searching',
    category: found.category,
    reporter: { $ne: found.reporter },
  }).session(session)
  const owners = reports.filter((lost) => isMatch(lost, found)).map((lost) => lost.reporter!)
  return [...new Map(owners.map((id) => [id.toString(), id])).values()]
}

/** The listed items that may answer one of this person's lost reports, best first. */
export async function matchesFor(user: UserDoc, lost: ItemDoc) {
  const claimed = await Claim.distinct('item', { claimant: user._id, status: { $in: blockingClaimStatuses } })
  const { from, to } = foundBetween(lost.date)
  const candidates = await Item.find({
    type: 'found',
    status: listedStatus.found,
    category: lost.category,
    date: { $gte: from, $lte: to },
    reporter: { $ne: user._id },
    _id: { $nin: claimed },
  }).sort({ date: -1, _id: -1 })

  return candidates
    .filter((found) => isMatch(lost, found))
    .sort((a, b) => score(lost, b)! - score(lost, a)!)
    .slice(0, matching.perReport)
}
