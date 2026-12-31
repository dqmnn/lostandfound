import type { ReactNode } from 'react'

export interface Row {
  key: string
  /** Usually a `RowPhoto`. */
  picture?: ReactNode
  title: string
  /** A reference or a short figure, quiet below the title. */
  reference?: string
  detail?: ReactNode
  /** One button or link. */
  action?: ReactNode
}

interface Props {
  rows: Row[]
  label?: string
  /** What a row's title is: `h2` with no section heading above, `p` in a list that stands before the `h1`. */
  heading?: 'h2' | 'h3' | 'p'
}

/** Rows for queues, ledgers and history, in a card of their own. The action drops below when there is no room. */
export function DataList({ rows, label, heading: Heading = 'h3' }: Props) {
  return (
    <ul aria-label={label} className="rounded-lg bg-card px-4 shadow-card">
      {rows.map(({ key, picture, title, reference, detail, action }) => (
        <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-3 first:border-0">
          {picture && <span className="shrink-0 self-start">{picture}</span>}
          <div className="flex-[1_1_9rem]">
            <Heading className="leading-tight font-semibold">{title}</Heading>
            {reference && <p className="mt-0.5 text-sm text-soft">{reference}</p>}
            {detail && <div className="mt-0.5 text-sm text-soft">{detail}</div>}
          </div>
          {action && <div className="ml-auto">{action}</div>}
        </li>
      ))}
    </ul>
  )
}
