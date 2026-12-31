import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { hold, itemTitle, queueLine, steady } from '../lib/desk.ts'
import { t } from '../lib/i18n/index.ts'
import type { Meta, QueueRow, QueueView } from '../lib/types.ts'
import { DataList } from './DataList.tsx'
import { RowLink } from './RowLink.tsx'
import { RowPhoto } from './RowPhoto.tsx'
import { EmptyState } from './States.tsx'

interface Props {
  rows: QueueRow[]
  more: boolean
  view: QueueView
  meta: Meta
  /** Rows carry their desk's name, where the list holds more than one desk. */
  showDesk: boolean
  /** The list is what the page is about, and has headings. */
  main: boolean
  /** The list has been read since it was opened. Until then it simply follows. */
  read: boolean
  /** When this changes the person has moved on, so the list is put in its proper order. */
  resetKey: string
}

/** One desk list, which is looked at again while open without moving its rows about. */
export function QueueList({ rows, more, view, meta, showDesk, main, read, resetKey }: Props) {
  const { pathname, search } = useLocation()
  const [state, setState] = useState(() => ({ resetKey, rows, read, held: hold(rows) }))
  let { held } = state
  if (state.resetKey !== resetKey || state.rows !== rows || state.read !== read) {
    held = state.resetKey === resetKey && state.read ? steady(state.held, rows, more) : hold(rows)
    setState({ resetKey, rows, read, held })
  }

  if (!held.length) {
    return <EmptyState as={main ? 'h2' : 'p'} title={t.desk.empty[view]} hint={t.desk.emptyHint[view]} />
  }

  return (
    <DataList
      heading={main ? 'h3' : 'p'}
      label={view === 'disposal' ? t.desk.heading.disposal(meta.limits.disposalAfterDays) : t.desk.heading[view]}
      rows={held.map(({ row, gone, added }) => {
        const to = `/desk/items/${row.ref}`
        const { lines, action } = queueLine(row, view, meta)
        const desk = showDesk ? meta.desks.find((each) => each.id === row.desk) : undefined
        const shown = gone ? [t.desk.gone] : [added ? t.desk.added : '', desk ? t.desk.row.atDesk(desk.name) : '', ...lines]
        return {
          key: row.ref,
          picture: <RowPhoto item={row} />,
          reference: row.ref,
          title: itemTitle(row),
          detail: shown.filter(Boolean).map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          )),
          action: !gone && (
            <RowLink
              to={{ pathname: to, search }}
              aria-current={pathname === to ? 'page' : undefined}
              action={action}
              about={row.ref}
              plain={action === t.desk.actions.open}
            />
          ),
        }
      })}
    />
  )
}
