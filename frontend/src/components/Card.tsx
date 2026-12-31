import type { ReactNode } from 'react'

/** A white group on the page. Never put one inside another. */
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg bg-card p-4 shadow-card">
      {title && <h2 className="mb-3 text-heading font-semibold">{title}</h2>}
      {children}
    </section>
  )
}

interface FactsProps {
  facts: { term: string; value: string }[]
  /** The value goes below its term, for terms that are long. */
  stacked?: boolean
}

/** What is known about something, a line for each. */
export function Facts({ facts, stacked = false }: FactsProps) {
  return (
    <dl className="-my-2.5">
      {facts.map(({ term, value }) => (
        <div key={term} className={`border-t border-line py-2.5 first:border-0 ${stacked ? '' : 'flex flex-wrap gap-x-4'}`}>
          <dt className={stacked ? 'text-sm text-soft' : 'w-24 text-soft'}>{term}</dt>
          <dd className="flex-[1_1_10rem] font-medium whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
