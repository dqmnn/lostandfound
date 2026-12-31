import { useId } from 'react'
import { Link } from 'react-router-dom'
import type { Category } from '../lib/types.ts'
import { Badge } from './Badge.tsx'
import { ItemPhoto } from './ItemPhoto.tsx'

interface Props {
  to: string
  photo: string | null
  category: Category
  title: string
  place: string
  date: string
  /** What tells this one from the others in its list. */
  badge?: string | undefined
}

/** One item in a list. The whole card is one link, named after the item. */
export function ItemCard({ to, photo, category, title, place, date, badge }: Props) {
  const id = useId()
  return (
    <Link
      to={to}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-more`}
      className="press group flex h-full flex-col overflow-hidden rounded-lg bg-card"
    >
      <ItemPhoto src={photo} category={category} alt="" lazy />
      <span className="flex flex-1 flex-col items-start p-3">
        <h2 id={`${id}-title`} className="text-base leading-snug font-semibold group-hover:text-accent">
          {title}
        </h2>
        <span id={`${id}-more`} className="flex flex-1 flex-col items-start text-sm text-soft">
          <span className="mt-1">{place}</span>
          <span>{date}</span>
          {badge && (
            <span className="mt-auto pt-2.5">
              <Badge tone="accent">{badge}</Badge>
            </span>
          )}
        </span>
      </span>
    </Link>
  )
}
