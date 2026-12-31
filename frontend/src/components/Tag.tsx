import { useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface SmallProps {
  to: string
  picture: ReactNode
  reference: string
  title: string
  place: string
  date: string
}

/** A tag in a list. The link around it is not clipped, so its focus outline shows. */
export function Tag({ to, picture, reference, title, place, date }: SmallProps) {
  const id = useId()
  return (
    <Link to={to} aria-labelledby={`${id}-ref ${id}-title`} aria-describedby={`${id}-where`} className="block h-full">
      <span className="tag block h-full">
        {picture}
        <span id={`${id}-ref`} className="mt-2.5 block text-ref font-bold condensed-ref">
          {reference}
        </span>
        <h2 id={`${id}-title`} className="mt-1 text-base leading-tight font-semibold">
          {title}
        </h2>
        <span id={`${id}-where`} className="mt-1 block text-sm text-manila-ink">
          <span className="block">{place}</span>
          <span className="block">{date}</span>
        </span>
      </span>
    </Link>
  )
}

interface LargeProps {
  picture: ReactNode
  stamp?: ReactNode
  reference: string
  title: string
  /** Ruled lines, as on a form. */
  facts: { term: string; value: string }[]
  /** The heading level of the title: `h1` when the tag is what the page is about. */
  as?: 'h1' | 'h2'
}

/** The tag of one item, hanging from its string. */
export function TagLarge({ picture, stamp, reference, title, facts, as: Heading = 'h1' }: LargeProps) {
  return (
    <div className="relative pt-2">
      <span aria-hidden className="absolute -top-9 left-1/2 z-10 -ml-[1.5px] h-17 w-[3px] rounded-b-sm bg-stamp" />
      <article className="tag tag-big">
        <div className="relative">
          {picture}
          {stamp && <div className="absolute top-2 right-1.5 max-w-[80%]">{stamp}</div>}
        </div>
        <p className="mt-3.5 text-ref-big font-bold whitespace-nowrap condensed-ref">{reference}</p>
        <Heading className="mt-0.5 text-title font-bold">{title}</Heading>
        <dl className="mt-3 border-t-[1.5px] border-manila-edge">
          {facts.map(({ term, value }) => (
            <div key={term} className="flex flex-wrap gap-x-2.5 border-b-[1.5px] border-manila-edge py-2 text-note">
              <dt className="w-[5.375rem] text-manila-ink">{term}</dt>
              <dd className="flex-[1_1_9rem] font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </div>
  )
}
