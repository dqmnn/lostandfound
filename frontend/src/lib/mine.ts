// What a person's claims and reports say on "My items", and which of them need something done.
import { claimSentence, deskName } from './claimView.ts'
import { formatDayTime, formatKes } from './format.ts'
import { t } from './i18n/index.ts'
import { nextSentence } from './itemView.ts'
import type { MyItem } from './queries.ts'
import type { Claim, Item, Meta } from './types.ts'

export interface Entry {
  key: string
  ref: string
  item: Pick<Item, 'photo' | 'category' | 'status'>
  title: string
  detail: string[]
  to: string
  action: string
}

const titleOf = (item: Pick<Item, 'title' | 'type'>) => item.title ?? t.item.idCardTitle(item.type)

/** A finder's part of a reward, said by where it has got to. */
function earningLine({ earning }: MyItem) {
  if (!earning?.amount) return null
  const amount = formatKes(earning.amount)
  if (earning.status === 'released') return t.mine.earned(amount)
  if (earning.status === 'awaiting_payment') return t.mine.earningDue(amount)
  return t.mine.earningHeld(amount)
}

/** Totals of what has reached a finder and what is on its way. */
export function earnings(items: MyItem[]) {
  let received = 0
  let coming = 0
  for (const { earning } of items) {
    if (!earning) continue
    if (earning.status === 'released') received += earning.amount
    else coming += earning.amount
  }
  return { received, coming }
}

/** Where a claim stands, in the few words a row has room for. */
function claimLine(claim: Claim, meta: Meta) {
  if (claim.status === 'approved' && claim.expiresAt) return t.mine.toPay(formatDayTime(claim.expiresAt))
  if (claim.status === 'pending') return claim.item.status === 'at_desk' ? t.mine.checking : t.mine.waiting
  if (claim.status === 'paid' && claim.payment?.status !== 'disputed') return t.mine.toCollect(deskName(claim, meta))
  return claimSentence(claim, meta)
}

export function sortMine(
  meta: Meta,
  claims: Claim[],
  items: MyItem[],
  matches: { lost: Item; matches: Item[] }[],
) {
  const claimEntry = (claim: Claim, action: string): Entry => ({
    key: claim.id,
    ref: claim.item.ref,
    item: claim.item,
    title: titleOf(claim.item),
    detail: [claimLine(claim, meta)],
    to: `/claims/${claim.id}`,
    action,
  })
  const reportEntry = (item: MyItem, action: string, to = `/items/${item.ref}`): Entry => ({
    key: item.ref,
    ref: item.ref,
    item,
    title: titleOf(item),
    detail: [whose(item), nextReport(item, meta), earningLine(item)].filter((line) => line !== null),
    to,
    action,
  })

  const toPay = claims.filter((claim) => claim.status === 'approved')
  const toCollect = claims.filter((claim) => claim.status === 'paid' && claim.payment?.status !== 'disputed')
  const toHandIn = items.filter((item) => item.type === 'found' && item.status === 'reported')

  const todo = [
    ...toPay.map((claim) => claimEntry(claim, t.mine.pay)),
    ...toCollect.map((claim) => claimEntry(claim, t.mine.showCode)),
    ...toHandIn.map((item) => reportEntry(item, t.mine.slip, `/items/${item.ref}/slip`)),
    ...matches.flatMap(({ lost, matches: found }) =>
      found.map((item) => ({
        key: `${lost.ref}-${item.ref}`,
        ref: item.ref,
        item,
        title: titleOf(item),
        detail: [t.mine.match(titleOf(lost))],
        to: `/items/${item.ref}`,
        action: t.mine.look,
      })),
    ),
  ]

  const done = new Set<unknown>([...toPay, ...toCollect])
  return {
    todo,
    claims: claims.filter((claim) => !done.has(claim)).map((claim) => claimEntry(claim, t.mine.open)),
    reports: items.filter((item) => !toHandIn.includes(item)).map((item) => reportEntry(item, t.mine.open)),
  }
}

/** Whether it was found or lost, where the other lines do not already tell. */
function whose(item: MyItem) {
  const told = item.type === 'lost' ? ['searching', 'matched'] : ['reported', 'at_desk']
  if (told.includes(item.status) || item.earning?.amount) return null
  return item.type === 'found' ? t.mine.foundReport : t.mine.lostReport
}

/** What happens next, worded for the person who reported it. */
function nextReport(item: MyItem, meta: Meta) {
  if (item.type === 'lost' && item.status === 'searching') return t.mine.searching
  if (item.type === 'found' && item.status === 'at_desk') return t.mine.listed
  if (item.type === 'lost' && item.status === 'matched') return t.mine.matched
  if (item.type === 'found' && item.status === 'ready_for_pickup') return t.mine.collecting
  if (item.type === 'found' && item.status === 'returned') return t.mine.returned
  return nextSentence(item, meta)
}
