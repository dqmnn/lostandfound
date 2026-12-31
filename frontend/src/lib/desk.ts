// What the desk screens work out for themselves.
import { FieldError } from './form.ts'
import { formatAgo, formatDayTime } from './format.ts'
import { t } from './i18n/index.ts'
import type { PhotoUpload } from './photoUpload.ts'
import type { DeskItem, Meta, QueueRow, QueueView, User } from './types.ts'

/** Whether the desk may act on this item: false for one the person found or is claiming. */
export const isDeskView = (item: Pick<DeskItem, 'view'>) => item.view === 'staff' || item.view === 'admin'

export const itemTitle = (item: Pick<DeskItem, 'title' | 'type'>) => item.title ?? t.item.idCardTitle(item.type)

/** A tag is printed for a found item that this desk holds, from check-in until it goes. */
export const hasTag = (item: Pick<DeskItem, 'type' | 'status' | 'desk'>, user: Pick<User, 'role' | 'desk'>) =>
  item.type === 'found' &&
  ['at_desk', 'reserved', 'ready_for_pickup'].includes(item.status) &&
  (user.role === 'admin' || item.desk === user.desk)

/** What a row of a desk list says, and the thing to do first with it. */
export function queueLine(row: QueueRow, view: QueueView, meta: Meta): { lines: string[]; action: string } {
  const words = t.desk.row
  const { actions } = t.desk
  if (!isDeskView(row)) return { lines: [words.conflict], action: actions.open }

  switch (view) {
    case 'incoming':
      return {
        lines: [words.foundAt(t.locations[row.location]), row.expiresAt ? words.expires(formatDayTime(row.expiresAt)) : ''],
        action: actions.checkIn,
      }
    case 'claims': {
      const { count = 0, oldestAt, waiverAsked } = row.claims ?? {}
      return {
        lines: [oldestAt ? words.claims(count, formatAgo(oldestAt)) : '', waiverAsked ? words.waiverAsked : ''],
        action: count > 1 ? actions.compare : actions.review,
      }
    }
    case 'pickup': {
      const { pickup } = row
      if (!pickup) return { lines: [], action: actions.open }
      const ago = formatAgo(pickup.paidAt)
      return {
        lines: [
          pickup.amount ? words.paid(ago) : words.waived(ago),
          pickup.disputed ? words.disputed : '',
          pickup.locked ? words.locked : '',
          pickup.uncollected ? words.uncollected(meta.limits.collectionFlagDays) : '',
        ],
        action: pickup.disputed || pickup.locked ? actions.open : actions.handOver,
      }
    }
    case 'shelf':
    case 'disposal':
      return { lines: [row.listedAt ? words.listed(formatAgo(row.listedAt)) : ''], action: actions.open }
  }
}

/** "LF-0012", "lf 12" or "12" as the reference it means, or null if it is none of these. */
export function readReference(text: string, { prefix, digits }: Meta['reference']): string | null {
  const match = new RegExp(`^\\s*(?:${prefix}[\\s-]*)?(\\d{1,9})\\s*$`, 'i').exec(text)
  const number = Number(match?.[1])
  return number > 0 ? `${prefix}-${String(number).padStart(digits, '0')}` : null
}

export interface Held<Row> {
  row: Row
  /** No longer in the list, but left in place until the person moves on. */
  gone: boolean
  /** Arrived after the list was opened. */
  added: boolean
}

export const hold = <Row>(rows: Row[]): Held<Row>[] => rows.map((row) => ({ row, gone: false, added: false }))

/**
 * A newer copy of a list laid over what is on screen, so that nothing under a finger or a
 * reader moves: rows stay where they are, those that left are marked, and new ones go last.
 * `more` says further pages exist, so a row pushed onto one has not left.
 */
export function steady<Row extends Pick<DeskItem, 'ref' | 'date'>>(
  shown: Held<Row>[],
  rows: Row[],
  more: boolean,
): Held<Row>[] {
  const now = new Map(rows.map((row) => [row.ref, row]))
  const last = rows.at(-1)?.date
  const before = new Set(shown.map(({ row }) => row.ref))
  // Rows after the last one already shown come from a further page, so are not news.
  const lastKnown = rows.findLastIndex((row) => before.has(row.ref))
  return [
    ...shown.map((held) => {
      const fresh = now.get(held.row.ref)
      if (fresh) return { ...held, row: fresh, gone: false }
      return more && last !== undefined && held.row.date <= last ? held : { ...held, gone: true }
    }),
    ...rows.flatMap((row, index) =>
      before.has(row.ref) ? [] : [{ row, gone: false, added: shown.length > 0 && index < lastKnown }],
    ),
  ]
}

/** Uploads the desk's photo, which must have been chosen. */
export async function deskPhoto(photo: PhotoUpload) {
  const photoId = await photo.upload()
  if (!photoId) throw new FieldError('photo', t.desk.intake.photoNeeded)
  return photoId
}
