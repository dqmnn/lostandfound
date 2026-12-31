// What an item page says, worked out from what the API sent. Nothing is guessed.
import type { Step } from '../components/Timeline.tsx'
import { formatDay, formatDayTime, formatHours } from './format.ts'
import { t } from './i18n/index.ts'
import type { Item, ItemStatus, Meta } from './types.ts'

export function itemFacts(item: Item, meta: Meta) {
  const desk = meta.desks.find((each) => each.id === item.desk)
  const campus = meta.campuses.find((each) => each.key === item.campus)
  // The date stays in one piece when the line is too long for both.
  const date = formatDay(item.date).replaceAll(' ', '\u00a0')
  const place = t.item.placeAndDate(t.locations[item.location], date)
  const facts = [{ term: item.type === 'found' ? t.item.found : t.item.lost, value: place }]

  if (item.type === 'lost' && campus) facts.push({ term: t.item.campus, value: campus.name })
  // Once it is returned or closed, no desk holds it.
  const held = ['reported', 'at_desk', 'reserved', 'ready_for_pickup'].includes(item.status)
  if (desk && held) {
    facts.push({
      term: item.status === 'reported' ? t.item.handInAt : t.item.heldAt,
      value: t.item.deskAt(desk.name, desk.place),
    })
    facts.push({ term: t.item.deskHours, value: formatHours(desk.hours) })
  }
  facts.push({ term: t.item.reference, value: item.ref })
  return facts
}

/** Where the item stands now, in a few words: which desk to go to, if there is one to go to. */
export function standing(item: Item, meta: Meta): string {
  const desk = meta.desks.find((each) => each.id === item.desk)?.name
  if (desk && (item.status === 'at_desk' || item.status === 'ready_for_pickup')) return t.statusAt[item.status](desk)
  return t.statuses[item.status]
}

export function nextSentence(item: Item, meta: Meta): string {
  if (item.type === 'lost' && item.status === 'returned') return t.next.returned()
  const desk = meta.desks.find((each) => each.id === item.desk)?.name ?? null
  return t.next[item.status]({ desk, by: item.expiresAt ? formatDayTime(item.expiresAt) : null })
}

/** How far each status has got. A status that ends the story early has no steps. */
const reached: Partial<Record<ItemStatus, number>> = {
  reported: 0,
  at_desk: 1,
  reserved: 2,
  ready_for_pickup: 3,
  searching: 1,
  matched: 2,
}

export function itemSteps(item: Item): Step[] {
  const { steps } = t.item
  const labels =
    item.type === 'found'
      ? [steps.found, steps.atDesk, steps.claim, steps.collect]
      : [steps.reportedLost, steps.search, steps.match, steps.back]
  const current = item.status === 'returned' ? labels.length : reached[item.status]
  if (current === undefined) return []
  return labels.map((label, index) => ({
    label,
    detail: index === 0 ? formatDay(item.date) : undefined,
    // A reported item is at the first step: it is found but not yet handed in.
    state: index < current || index === 0 ? 'done' : index === current ? 'current' : 'todo',
  }))
}
