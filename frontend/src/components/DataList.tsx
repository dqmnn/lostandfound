import type { ReactNode } from 'react'

export interface Row {
  key: string
  /** A reference, or a short figure. */
  reference: string
  title: string
  detail?: ReactNode
  /** One button or link. */
  action?: ReactNode
}

/** Ruled rows for queues, ledgers and history. The action drops below when there is no room. */
interface Props {
  rows: Row[]
  label?: string
  /** What a row's title is: `h2` with no section heading above, `p` in a list that stands before the `h1`. */
  heading?: 'h2' | 'h3' | 'p'
}

export function DataList({ rows, label, heading: Heading = 'h3' }: Props) {
  return (
    <ul aria-label={label} className="border-b border-line">
      {rows.map(({ key, reference, title, detail, action }) => (
        <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2.5">
          <span className="min-w-16 text-heading font-bold condensed-ref">{reference}</span>
          <div className="flex-[1_1_9rem]">
            <Heading className="leading-tight font-semibold">{title}</Heading>
            {detail && <div className="text-sm text-soft">{detail}</div>}
          </div>
          {action && <div className="ml-auto">{action}</div>}
        </li>
      ))}
    </ul>
  )
}
